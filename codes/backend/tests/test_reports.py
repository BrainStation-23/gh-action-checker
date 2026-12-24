"""The reports against invented learners: what a question finds, and what each file says."""

from __future__ import annotations

import csv
import io
import json
import unittest
import zipfile
from collections.abc import Sequence
from typing import Final

from app.contracts import Asked, BadQuestion, Json, RepoRef
from app.enums import ExportFormat, Lang, ReportName
from app.modules.reports.columns import number, percent
from app.modules.reports.query import totals
from app.modules.reports.service import Reports
from app.modules.reports.sets import REPORTS
from app.settings import Settings
from app.support.answers import Texts, words

SCORING: Final[Json] = {
    "statuses": {"pass": {"title": "Pass"}, "fail": {"title": "Fail"}},
    "categories": {"must": {"title": "Must pass"}},
    "bands": [{"title": "Good"}, {"title": "Fair"}],
    "items": [{"key": "test", "title": "Unit tests", "category": "must"}],
}


def learner(number: int, percent: float, status: str) -> Json:
    mark = {"key": "test", "status": status, "share": percent / 100, "earned": percent / 10, "marks": 10, "detail": f"=1+{number} | seen"}
    return {
        "id": f"learner-{number}",
        "name": ("অনন্যা", "Babul", "Chitra")[number - 1],
        "project": "project-1",
        "repo": f"acme/shop-{number}",
        "stacks": [{"stack": "node"}, {"stack": "react"}][: number % 2 + 1],
        "passed": status == "pass",
        "band": "Good" if percent > 60 else "Fair",
        "percent": percent,
        "earned": percent,
        "total": 100,
        "needs": [],
        "marks": [mark],
        "checks": {"aidlc": {"status": status, "items": [{"name": "README", "status": "pass"}, {"name": "audit log", "status": status}]}},
    }


def commit(at: str, kind: str, title: str) -> Json:
    return {"sha": "abc123", "at": at, "title": title, "kind": kind, "size": "small", "added": 5, "removed": 1, "files": 1, "signed": False, "tested": False}


class Saved:
    def current(self, lang: Lang) -> tuple[str, list[Json]]:
        learners = [learner(1, 80, "pass"), learner(2, 40, "fail"), learner(3, 55, "fail")]
        return "one", [{"key": "hr", "title": "HR", "projects": {"project-1": "Leave"}, "scoring": SCORING, "learners": learners}]


class Twice(Saved):
    """The same people in two modules."""

    def current(self, lang: Lang) -> tuple[str, list[Json]]:
        version, (hr,) = super().current(lang)
        again = [{**one, "id": one["id"].replace("learner", "second")} for one in hr["learners"]]
        return version, [hr, {**hr, "key": "crm", "title": "CRM", "projects": {"project-1": "Leads"}, "learners": again}]


class Told:
    revision = 1

    def report(self) -> Json:
        tools = [{"key": key, "name": name, "icon": "x", "kind": "assistant"} for key, name in (("claude", "Claude Code"), ("cursor", "Cursor"))]
        proof = {"kind": "signed", "count": 2, "samples": ["abc"], "since": "2026-03-02"}
        repo = {"last": "2026-03-04T10:00:00+06:00", "commits": 3, "tools": [{"key": "claude", "proofs": [proof]}], "lines": 10, "signed": 2}
        repo["tools"][0]["strength"] = repo["surest"] = "sure"
        repo["tools"].append({"key": "cursor", "proofs": [{**proof, "kind": "hint"}], "strength": "hint"})
        repo["ways"] = [{"key": "signed", "count": 2, "samples": ["abc"]}]
        repo["log"] = {"asked": 5, "helpers": 1, "kinds": {"prompt": 3, "approval": 2}}
        repo["stages"] = [{"path": "aidlc-docs/aidlc-state.md", "done": 6, "of": 8, "list": []}]
        repo["boxes"] = {"files": 1, "done": 3, "of": 4, "list": []}
        repo["spent"] = {"stages": 2, "input": 100, "output": 900, "cost": 1.5, "models": []}
        repo["place"] = {"branch": "work", "commit": "abc"}
        repo["models"] = [{"maker": "anthropic", "model": "Opus 4.8", "source": "signed", "count": 2, "samples": ["abc"]}]
        repo["claims"] = {"checked": 4, "wrong": 1, "list": [{"kind": "command", "said": "make fly", "file": "README.md", "line": 3}]}
        return {"tools": tools, "makers": {"anthropic": {"name": "Anthropic", "icon": "x"}}, "learners": {"learner-1": repo}}

    def commits(self) -> dict[str, list[Json]]:
        return {
            "learner-1": [commit("2026-03-04T23:30:00+06:00", "fix", "fix: ছুটি"), commit("2026-03-02T09:00:00+06:00", "feat", "feat: @SUM(A1)")],
            "learner-2": [commit("2026-03-03T12:00:00+06:00", "feat", "feat: list")],
        }

    def tech(self) -> dict[str, list[Json]]:
        return {"learner-1": [{"key": "postgresql", "count": 2, "files": ["docker-compose.yml", "package.json"]}]}

    def follow(self, repos: Sequence[RepoRef]) -> None:
        return None


class Odd(Told):
    """One repo nobody read yet, and one with a folder that is called like a formula."""

    def report(self) -> Json:
        told = super().report()
        told["learners"]["learner-1"]["claims"]["list"][0]["file"] = "=1+1/README.md"
        told["learners"]["learner-2"] = {"state": "waiting"}
        return told


class ReportsTest(unittest.TestCase):
    def setUp(self) -> None:
        self.reports = Reports(Texts(Settings.read({})), Saved(), Told())

    def ask(self, name: ReportName, *asked: tuple[str, str], lang: Lang = Lang.EN) -> Json:
        found: Json = json.loads(self.reports.page(name, lang, asked).body)
        return found

    def ids(self, *asked: tuple[str, str]) -> list[str]:
        return [row["learner"][-1] for row in self.ask(ReportName.LEARNERS, *asked)["rows"]]

    def file(self, name: ReportName, form: ExportFormat, asked: Asked = (), lang: Lang = Lang.EN) -> bytes:
        return self.reports.file(name, lang, asked, form).body

    def test_two_modules_with_a_project_1_are_told_apart(self) -> None:
        found = self.ask(ReportName.LEARNERS)
        self.assertFalse(next(column for column in found["columns"] if column["key"] == "module")["shown"], "one module says nothing")
        reports = Reports(Texts(Settings.read({})), Twice(), Told())
        found = json.loads(reports.page(ReportName.LEARNERS, Lang.EN, ()).body)
        columns = {column["key"]: column for column in found["columns"]}
        self.assertTrue(columns["module"]["shown"])
        self.assertEqual(columns["project"]["labels"], {"hr/project-1": "Project 1 (Leave)", "crm/project-1": "Project 1 (Leads)"})
        found = json.loads(reports.page(ReportName.LEARNERS, Lang.EN, (("is.project", "crm/project-1"),)).body)
        self.assertEqual({row["module"] for row in found["rows"]}, {"crm"})

    def test_somebody_in_two_modules_is_named_with_each(self) -> None:
        reports = Reports(Texts(Settings.read({})), Twice(), Told())
        names = {column["key"]: column.get("labels") for column in json.loads(reports.page(ReportName.LEARNERS, Lang.EN, ()).body)["columns"]}["learner"]
        self.assertEqual(len(set(names.values())), len(names), "no two lines read the same")
        self.assertTrue(all(name.endswith((" · HR", " · CRM")) for name in names.values()), names)
        one = next(column for column in self.ask(ReportName.LEARNERS)["columns"] if column["key"] == "learner")["labels"]
        self.assertFalse(any("·" in name for name in one.values()), "one module says nothing")

    def test_a_repo_of_two_projects_counts_once(self) -> None:
        columns = (number("stars", once=True), number("runs"))
        rows = [{"repo": repo, "stars": stars, "runs": 1} for repo, stars in (("Acme/shop", 3), ("acme/shop", 3), ("acme/till", 2))]
        self.assertEqual(totals(columns, rows), {"stars": 5, "runs": 3})

    def test_every_report_and_column_has_its_words(self) -> None:
        for lang in Lang:
            known = words(lang)
            for name, report in REPORTS.items():
                missing = [column.key for column in report.columns if f"rep.col.{column.key}" not in known]
                self.assertEqual((missing, f"rep.{name}" in known), ([], True), (lang, name))

    def test_sorts_and_pages(self) -> None:
        self.assertEqual(self.ids(), ["1", "3", "2"])
        self.assertEqual(self.ids(("sort", "learner")), ["2", "3", "1"])
        self.assertEqual(self.ids(("sort", "commits")), ["1", "2", "3"], "a row without the value comes last")
        page = self.ask(ReportName.LEARNERS, ("per", "10"), ("page", "2"))
        self.assertEqual((page["total"], page["rows"]), (3, []))

    def test_filters_add_up_and_a_choice_counts_as_if_it_were_open(self) -> None:
        self.assertEqual(self.ids(("is.band", "Fair")), ["3", "2"])
        self.assertEqual(self.ids(("is.band", "Fair"), ("min.percent", "50")), ["3"])
        self.assertEqual(self.ids(("is.stack", "react"), ("is.stack", "node")), ["1", "3", "2"])
        self.assertEqual(self.ids(("not.band", "Fair")), ["1"])
        self.assertEqual(self.ids(("not.stack", "react"), ("not.stack", "node")), [])
        left_out = self.ask(ReportName.LEARNERS, ("not.band", "Fair"))
        self.assertEqual(left_out["facets"]["band"], [["Good", 1], ["Fair", 2]], "a value that is left out still says how many it has")
        found = self.ask(ReportName.LEARNERS, ("is.band", "Fair"))
        self.assertEqual((found["facets"]["band"], found["facets"]["passed"]), ([["Good", 1], ["Fair", 2]], [["no", 2]]))

    def test_searches_what_is_read_not_the_keys(self) -> None:
        self.assertEqual(self.ids(("q", "অনন্যা")), ["1"])
        self.assertEqual(self.ids(("q", "claude node")), ["1"])
        self.assertEqual(self.ids(("q", "learner-1")), [])

    def test_what_the_reader_hides_finds_nothing(self) -> None:
        for word, hidden, found in (("babul", "person", []), ("shop-2", "person", []), ("babul", "branch", ["2"]), ("fair", "person", ["2", "3"])):
            with self.subTest(word=word, hidden=hidden):
                self.assertEqual(sorted(self.ids(("q", word), ("unseen", hidden))), found)
        with self.assertRaises(BadQuestion):
            self.ids(("unseen", "nobody"))
        self.assertEqual([self.ask(ReportName.AI, ("q", "work"), *hidden)["total"] for hidden in ((), (("unseen", "branch"),))], [1, 0])

    def test_a_repo_that_waits_has_no_approvals_yet(self) -> None:
        reports = Reports(Texts(Settings.read({})), Saved(), Odd())
        row = json.loads(reports.page(ReportName.AI, Lang.EN, [("is.learner", "learner-2")]).body)["rows"][0]
        self.assertEqual((row["approvals"], row["questions"]), (None, None))

    def test_a_range_goes_by_the_authors_own_clock(self) -> None:
        def titles(*asked: tuple[str, str]) -> list[str]:
            return [row["title"] for row in self.ask(ReportName.COMMITS, *asked)["rows"]]

        self.assertEqual(titles(("from", "2026-03-03"), ("to", "2026-03-04")), ["fix: ছুটি", "feat: list"])
        self.assertEqual(titles(("from", "2026-03-04T23:31")), [])
        self.assertEqual(self.ask(ReportName.COMMITS)["days"], [["2026-03-02", 1], ["2026-03-03", 1], ["2026-03-04", 1]])

    def test_a_board_has_a_lane_for_each_value(self) -> None:
        lanes = self.ask(ReportName.COMMITS, ("board", "kind"))["lanes"]
        self.assertEqual([(lane["value"], lane["total"], len(lane["rows"])) for lane in lanes], [("feat", 2, 2), ("fix", 1, 1)])

    def test_refuses_what_a_report_does_not_have(self) -> None:
        wrong = [("is.repo", "x"), ("sort", "nope"), ("min.learner", "1"), ("min.percent", "1e9"), ("page", "0"), ("per", "7"), ("from", "today")]
        wrong += [("from", "2026-02-31"), ("from", "২০২৬-০৩-০১"), ("page", "x")]
        wrong += [("cols", "nope"), ("board", "title"), ("drop", "x"), ("q", "a" * 200)]
        for asked in wrong:
            with self.subTest(asked), self.assertRaises(BadQuestion):
                self.reports.page(ReportName.COMMITS, Lang.EN, [asked])

    def test_every_file_holds_the_rows_that_were_asked_for(self) -> None:
        asked = [("is.kind", "feat"), ("cols", "at,title,added")]
        for form in (ExportFormat.MD, ExportFormat.HTML, ExportFormat.JSON, ExportFormat.CSV):
            with self.subTest(form):
                text = self.file(ReportName.COMMITS, form, asked).decode()
                self.assertIn("feat: list", text)
                self.assertNotIn("ছুটি", text)
        self.assertEqual(self.file(ReportName.COMMITS, ExportFormat.PDF, asked)[:5], b"%PDF-")
        book = zipfile.ZipFile(io.BytesIO(self.file(ReportName.COMMITS, ExportFormat.XLSX, asked)))
        self.assertIn("feat: list", book.read("xl/sharedStrings.xml").decode())

    def test_a_text_from_a_repo_never_runs_in_a_spreadsheet(self) -> None:
        rows = list(csv.reader(io.StringIO(self.file(ReportName.CHECKS, ExportFormat.CSV).decode("utf-8-sig"))))
        self.assertTrue(all(row[-1].startswith("'=1+") for row in rows[1:]), rows)
        book = zipfile.ZipFile(io.BytesIO(self.file(ReportName.CHECKS, ExportFormat.XLSX)))
        self.assertNotIn("<f>1+", book.read("xl/worksheets/sheet1.xml").decode())
        self.assertIn("\\| seen", self.file(ReportName.CHECKS, ExportFormat.MD).decode())

    def test_a_heading_from_a_repo_never_runs_either(self) -> None:
        reports = Reports(Texts(Settings.read({})), Saved(), Odd())
        text = reports.file(ReportName.CLAIMS, Lang.EN, [("group", "claim"), ("split", "file")], ExportFormat.CSV).body.decode("utf-8-sig")
        self.assertIn("'=1+1/README.md", next(csv.reader(io.StringIO(text))))

    def test_every_column_may_be_named(self) -> None:
        keys = [column["key"] for column in self.ask(ReportName.LEARNERS)["columns"]]
        self.assertEqual(len(self.ask(ReportName.LEARNERS, ("cols", ",".join(keys)))["rows"]), 3)

    def test_files_speak_the_readers_language(self) -> None:
        text = self.file(ReportName.LEARNERS, ExportFormat.MD, lang=Lang.BN).decode()
        self.assertIn("# শিক্ষার্থী", text)
        self.assertIn("৮০%", text)
        self.assertEqual(self.file(ReportName.LEARNERS, ExportFormat.PDF, lang=Lang.BN)[:5], b"%PDF-")

    def test_adds_rows_up_by_any_choice_or_time(self) -> None:
        found = self.ask(ReportName.COMMITS, ("group", "kind"))
        self.assertEqual([(row["kind"], row["rows"], row["added"]) for row in found["rows"]], [("feat", 2, 10), ("fix", 1, 5)])
        self.assertEqual([row["by_month"] for row in self.ask(ReportName.COMMITS, ("group", "by_month"))["rows"]], ["2026-03"])
        split = self.ask(ReportName.COMMITS, ("group", "learner"), ("split", "kind"), ("measure", "added"))
        self.assertEqual(split["rows"][0], {"learner": "learner-1", "kind:feat": 5, "kind:fix": 5, "total": 10})
        self.assertEqual([column["title"] for column in split["grouped"]][1:3], [words(Lang.EN)["act.kind.feat"], words(Lang.EN)["act.kind.fix"]])
        text = self.file(ReportName.COMMITS, ExportFormat.MD, [("group", "learner"), ("split", "kind")]).decode()
        self.assertIn("| অনন্যা | 1 | 1 | 2 |", text)

    def test_a_grouped_table_is_sorted_by_its_own_columns(self) -> None:
        def kinds(*asked: tuple[str, str]) -> list[str]:
            return [row["kind"] for row in self.ask(ReportName.COMMITS, ("group", "kind"), *asked)["rows"]]

        self.assertEqual((kinds(("sort", "rows")), kinds(("sort", "-rows"))), (["fix", "feat"], ["feat", "fix"]))
        split = [("group", "learner"), ("split", "kind"), ("measure", "added")]
        for key in ("total", "kind:feat"):
            self.assertEqual(self.ask(ReportName.COMMITS, *split, ("sort", key))["rows"][-1]["learner"], "learner-1" if key == "total" else "learner-2")
        with self.assertRaises(BadQuestion):
            self.ask(ReportName.COMMITS, ("sort", "rows"))

    def test_the_last_line_counts_every_row_once(self) -> None:
        found = self.ask(ReportName.LEARNERS, ("group", "stack"))
        self.assertEqual(found["totals"]["rows"], 3)
        self.assertNotEqual(sum(row["rows"] for row in found["rows"]), 3)

    def test_the_total_in_a_spreadsheet_is_the_total_on_the_page(self) -> None:
        asked = [("group", "band")]
        book = zipfile.ZipFile(io.BytesIO(self.file(ReportName.LEARNERS, ExportFormat.XLSX, asked)))
        page = book.read("xl/worksheets/sheet1.xml").decode()
        self.assertIn("<v>0.583</v>", page)
        self.assertNotRegex(page, r"<f>SUBTOTAL[^<]*</f><v>0\.583</v>")

    def test_a_spreadsheet_has_a_total_only_when_there_is_something_to_add_up(self) -> None:
        for name, says in ((ReportName.PARTS, False), (ReportName.CLAIMS, False), (ReportName.COMMITS, True)):
            with self.subTest(name):
                book = zipfile.ZipFile(io.BytesIO(self.file(name, ExportFormat.XLSX)))
                self.assertEqual("totalsRowCount" in book.read("xl/tables/table1.xml").decode(), says)

    def test_an_average_is_of_every_learner_never_of_averages(self) -> None:
        found = self.ask(ReportName.LEARNERS, ("group", "band"))
        self.assertEqual({row["band"]: row["percent"] for row in found["rows"]}, {"Good": 80, "Fair": 47.5})
        self.assertEqual((found["totals"]["percent"], found["totals"]["rows"]), (58.3, 3))
        split = self.ask(ReportName.LEARNERS, ("group", "project"), ("split", "band"), ("measure", "percent"))
        self.assertEqual(split["totals"], {"band:Good": 80, "band:Fair": 47.5, "total": 58.3})
        self.assertEqual(totals([percent("percent", exact="exact")], [{"percent": 10.0, "exact": 10.04}, {"percent": 10.1, "exact": 10.14}, {"percent": 10.0, "exact": 10.04}]), {"percent": 10.1})

    def test_every_report_can_be_narrowed_by_what_is_known_of_the_learner(self) -> None:
        self.assertEqual(self.ask(ReportName.COMMITS, ("is.model", "Opus 4.8"))["total"], 2)
        self.assertEqual(self.ask(ReportName.PARTS, ("is.stack", "postgresql"), ("is.status", "pass"))["total"], 2)

    def test_says_what_is_known_of_the_work_with_ai(self) -> None:
        row = self.ask(ReportName.AI, ("is.learner", "learner-1"))["rows"][0]
        self.assertEqual((row["model"], row["maker"], row["kept"], row["missed"], row["wrong"]), (["Opus 4.8"], ["anthropic"], 2, 0, 1))
        self.assertEqual((row["assistant"], row["hinted"], row["sure"], row["ways"]), (["claude"], ["cursor"], "sure", 1))
        self.assertEqual((row["asked"], row["approvals"], row["questions"], row["place"]), (5, 2, 0, "work"))
        self.assertEqual([row[key] for key in ("staged", "stages", "ticked", "boxes", "recorded", "price")], [6, 8, 3, 4, 1000, 1.5])
        self.assertIsNone(self.ask(ReportName.AI, ("is.learner", "learner-2"))["rows"][0]["staged"], "a repo that was not read says nothing")
        self.assertEqual(self.ask(ReportName.CLAIMS)["rows"][0]["said"], "make fly")

    def test_several_reports_fit_in_one_file(self) -> None:
        names = [ReportName.LEARNERS, ReportName.COMMITS]

        def made(form: ExportFormat) -> bytes:
            return self.reports.bundle(names, Lang.EN, [("is.learner", "learner-1"), ("min.percent", "1")], form).body

        self.assertEqual(sorted(zipfile.ZipFile(io.BytesIO(made(ExportFormat.CSV))).namelist()), ["commits.csv", "learners.csv"])
        self.assertEqual([one["report"] for one in json.loads(made(ExportFormat.JSON))["reports"]], ["learners", "commits"])
        self.assertEqual(made(ExportFormat.PDF)[:5], b"%PDF-")
        text = zipfile.ZipFile(io.BytesIO(made(ExportFormat.DOCX))).read("word/document.xml").decode()
        self.assertIn("ছুটি", text)
        self.assertNotIn("feat: list", text, "the filter counts in both")

    def test_every_format_writes_every_report(self) -> None:
        for form in ExportFormat:
            with self.subTest(form):
                self.assertTrue(self.reports.bundle(list(ReportName), Lang.BN, [], form).body)


if __name__ == "__main__":
    unittest.main()
