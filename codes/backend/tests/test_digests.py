"""The two drawn reports against invented people: what each part says, and that every file opens and says the same."""

from __future__ import annotations

import csv
import io
import json
import re
import unittest
import zipfile
from collections.abc import Sequence
from itertools import pairwise
from typing import Final
from xml.etree import ElementTree

import yaml
from app.contracts import Json, RepoRef
from app.enums import DigestName, ExportFormat, Lang
from app.modules.reports.digests.read import MOST_DAYS, work_of
from app.modules.reports.service import Reports
from app.settings import Settings
from app.support.answers import Texts

ITEMS: Final = (("test", "Unit tests", 40), ("docs", "Documents", 35), ("scan", "Scan", 20), ("cloud", "Cloud scan", 5))
SCORING: Final[Json] = {
    "statuses": {"pass": {"title": "Pass"}, "fail": {"title": "Fail"}, "partial": {"title": "Partial"}, "na": {"title": "Not run"}},
    "categories": {"must": {"title": "Must pass"}},
    "bands": [{"title": "Good", "min": 70, "tone": "blue"}, {"title": "Fair", "min": 50, "tone": "amber"}, {"title": "Needs work", "min": 0, "tone": "red"}],
    "items": [{"key": key, "title": title, "marks": marks, "category": "must", "check": key} for key, title, marks in ITEMS],
}
LONG: Final = " ".join(["Bartholomew-Maximilian Featherstonehaugh-Cholmondeley von und zu Hohenlohe-Langenburg"] * 2)
FILES: Final = tuple(ExportFormat)


def learner(number: int, shares: Sequence[float], *, name: str = "", project: str = "one") -> Json:
    """`shares` is how much of each item was earned; the last item was not run for anyone."""
    marks = [
        {"key": key, "status": "na" if key == "cloud" else "pass" if share == 1 else "partial" if share else "fail", "earned": share * worth, "marks": worth, "detail": f"{key} says <no> & =1+1"}
        for (key, _, worth), share in zip(ITEMS, (*shares, 0), strict=True)
    ]
    percent = sum(mark["earned"] for mark in marks)
    return {
        "id": f"one--learner-{number}",
        "name": name or f"Learner {number} (AC{number:03})",
        "project": project,
        "repo": f"acme/{number}",
        "stacks": [{"stack": "node"}],
        "passed": percent >= 90,
        "band": next(band["title"] for band in SCORING["bands"] if percent >= band["min"]),
        "percent": percent,
        "earned": percent,
        "total": 100,
        "needs": [mark["key"] for mark in marks if mark["status"] in ("fail", "partial")],
        "marks": marks,
        "checks": {"test": {"status": "fail", "items": [{"name": "api", "status": "fail", "detail": "2 failed", "passed": 6, "failed": 2, "coverage": 50}]}},
        "quality_parts": {},
    }


def repo(days: dict[str, int]) -> Json:
    commits = sum(days.values())
    return {
        "state": "ready",
        "commits": commits,
        "signed": 1,
        "streak": 3,
        "days": [[day, count, 10, 2] for day, count in days.items()],
        "dayKinds": [[day, {"feat": count}] for day, count in days.items()],
        "kinds": {"feat": commits},
        "habits": {"typed": commits},
        "tools": [{"key": "helper", "proofs": [{"kind": "signed", "count": 1, "samples": [], "since": "2026-03-02"}]}],
        "models": [],
        "claims": {"checked": 4, "wrong": 1, "list": []},
        "lines": 10,
        "last": "2026-03-05T10:00:00+06:00",
    }


class Saved:
    def __init__(self, learners: list[Json]) -> None:
        self._learners = learners

    def current(self, lang: Lang) -> tuple[str, list[Json]]:
        projects = {"one": "Project 1: Shop", "two": LONG}
        module = {"key": "one", "title": "Acme", "week": "Week 1", "updated": "2026-03-06T08:00:00+06:00", "projects": projects, "scoring": SCORING}
        return "one", [{**module, "learners": self._learners}]


class Told:
    revision = 1

    def __init__(self, repos: dict[str, Json]) -> None:
        self._repos = repos

    def report(self) -> Json:
        tools = [{"key": "helper", "name": "Helper", "icon": "spark", "kind": "assistant"}]
        return {"tools": tools, "makers": {}, "learners": self._repos}

    def commits(self) -> dict[str, list[Json]]:
        return {}

    def tech(self) -> dict[str, list[Json]]:
        return {}

    def follow(self, repos: Sequence[RepoRef]) -> None:
        return None


THREE: Final = (learner(1, (1, 0.6, 1)), learner(2, (0, 0.2, 1), project="two"), learner(3, (0.5, 0.6, 0)))
REPOS: Final = {"one--learner-1": repo({"2026-03-02": 4, "2026-03-04": 2}), "one--learner-2": repo({"2026-03-04": 7})}


def reports(learners: Sequence[Json] = THREE, repos: dict[str, Json] | None = None) -> Reports:
    return Reports(Texts(Settings.read({})), Saved(list(learners)), Told(REPOS if repos is None else repos))


def asked(source: Reports, name: DigestName = DigestName.GROUP, key: str = "", lang: Lang = Lang.EN) -> Json:
    answer = source.digest(name, lang, key)
    assert answer
    found: Json = json.loads(answer.body)
    return found


def part(digest: Json, key: str) -> Json:
    return next((one for one in digest["parts"] if one["key"] == key), {})


class GroupTest(unittest.TestCase):
    def setUp(self) -> None:
        self.digest = asked(reports())

    def test_the_first_screen_answers(self) -> None:
        self.assertEqual(self.digest["says"], "49.7 of 100 marks on average. 0 of 3 passed.")
        self.assertEqual((self.digest["score"]["text"], self.digest["score"]["note"]), ("49.7", "Needs work"))
        self.assertEqual([mark["name"] for mark in part(self.digest, "next")["marks"]], ["Unit tests", "Documents", "Scan"])
        self.assertEqual([mark["text"] for mark in part(self.digest, "facts")["marks"]], ["0 of 3", "6", "13", "2 of 2"])

    def test_the_stairs_lead_from_all_marks_to_the_average(self) -> None:
        stairs = part(self.digest, "items")["marks"]
        self.assertEqual(stairs[0]["start"], 1)
        self.assertAlmostEqual(stairs[-1]["value"], self.digest["score"]["value"])
        self.assertTrue(all(one["value"] == two["start"] for one, two in pairwise(stairs)))

    def test_an_item_nobody_ran_comes_last_and_is_nothing_to_do(self) -> None:
        self.assertEqual((part(self.digest, "items")["marks"][-1]["key"], part(self.digest, "items")["marks"][-1]["hue"]), ("cloud", "chart-rest"))
        self.assertNotIn("cloud", [axis["key"] for axis in part(self.digest, "help")["axes"]])

    def test_who_loses_the_most_is_helped_first(self) -> None:
        self.assertEqual([row["name"] for row in part(self.digest, "help")["marks"]], ["Learner 2", "Learner 3", "Learner 1"])
        self.assertEqual(part(self.digest, "help")["marks"][0]["text"], "68")
        self.assertIn("has not passed yet", part(self.digest, "help")["says"])

    def test_who_has_not_passed_comes_before_who_lost_more(self) -> None:
        passed, short = {**learner(1, (0, 0.2, 1)), "passed": True}, {**learner(2, (1, 0.6, 1)), "passed": False}
        told = part(asked(reports((passed, short))), "help")
        self.assertEqual([row["name"] for row in told["marks"]], ["Learner 2", "Learner 1"])
        everyone = part(asked(reports((passed, {**short, "passed": True}))), "help")
        self.assertEqual(everyone["marks"][0]["name"], "Learner 1")
        self.assertTrue(everyone["says"].startswith("Everyone has passed. Learner 1"))

    def test_a_day_without_work_is_there_and_a_repo_not_read_is_named(self) -> None:
        self.assertEqual([(day["key"], day["value"]) for day in part(self.digest, "days")["marks"]], [("2026-03-02", 4), ("2026-03-03", 0), ("2026-03-04", 9)])
        self.assertEqual(self.digest["left"], ["1 repo has no git history to count yet, so its days and AI use are left out."])

    def test_a_false_date_never_makes_the_graph_wider(self) -> None:
        for days in ([("1970-01-01", "one", 1), ("2099-12-31", "one", 2)], [("2026-03-02", "one", 1), ("2026-04-20", "one", 2)]):
            work = work_of(days)
            assert work
            self.assertLessEqual(len(work.stretches), MOST_DAYS + 1)
            self.assertEqual(sum(held.total() for _, held in work.stretches), 3)

    def test_a_group_of_one_and_a_group_of_nobody(self) -> None:
        one = asked(reports(THREE[:1]))
        self.assertEqual(part(one, "people")["says"], "One person was checked so far.")
        self.assertEqual(len(part(one, "projects")["marks"]), 1)
        nobody = asked(reports([]))
        self.assertEqual((nobody.get("score"), nobody.get("parts", [])), (None, []))
        self.assertIn("Nobody", nobody["says"])

    def test_an_address_without_a_report(self) -> None:
        self.assertIsNone(reports().digest(DigestName.GROUP, Lang.EN, "nope"))
        self.assertIsNone(reports().digest(DigestName.STUDENT, Lang.EN, ""))
        self.assertIsNone(reports().digest_file(DigestName.STUDENT, Lang.EN, "nope", ExportFormat.PDF))


class StudentTest(unittest.TestCase):
    def test_what_to_win_comes_in_order_and_nobody_else_is_in_it(self) -> None:
        found = asked(reports(), DigestName.STUDENT, "one--learner-2")
        self.assertEqual(found["says"], "You have 27 of 100 marks.")
        self.assertEqual([(mark["key"], mark["note"]) for mark in part(found, "fix")["marks"]], [("test", "+40"), ("docs", "+28")])
        self.assertEqual(part(found, "fix")["marks"][0]["parts"][0], {"key": "0", "name": "api", "text": "2 failed"})
        self.assertEqual([mark["name"] for mark in part(found, "well")["marks"]], ["Scan", "Says what it is for", "Days in a row"])
        self.assertFalse(re.search(r"Learner [13]", json.dumps(found)))

    def test_the_way_ends_at_all_marks(self) -> None:
        climb = part(asked(reports(), DigestName.STUDENT, "one--learner-3"), "climb")
        self.assertAlmostEqual(climb["marks"][-1]["value"], 1)
        self.assertEqual([band["name"] for band in climb["axes"]], ["Fair", "Good"])

    def test_without_a_history_the_days_are_left_out_and_said(self) -> None:
        found = asked(reports(repos={}), DigestName.STUDENT, "one--learner-1")
        self.assertEqual((part(found, "days"), part(found, "ai"), len(found["left"])), ({}, {}, 1))

    def test_speaks_the_readers_language(self) -> None:
        found = asked(reports(), DigestName.STUDENT, "one--learner-2", Lang.BN)
        self.assertIn("২৭", found["says"])
        self.assertNotRegex(json.dumps([found["says"], part(found, "climb")["says"]], ensure_ascii=False), r"[0-9]")


class FilesTest(unittest.TestCase):
    def body(self, form: ExportFormat, source: Reports, name: DigestName = DigestName.GROUP, key: str = "", lang: Lang = Lang.EN) -> bytes:
        file = source.digest_file(name, lang, key, form)
        assert file
        return file.body

    def opened(self, form: ExportFormat, body: bytes) -> None:
        """Each file is what its name says, all the way in."""
        match form:
            case ExportFormat.PDF:
                self.assertTrue(body.startswith(b"%PDF-") and body.rstrip().endswith(b"%%EOF"))
            case ExportFormat.DOCX | ExportFormat.XLSX:
                held = zipfile.ZipFile(io.BytesIO(body))
                for name in held.namelist():
                    if name.endswith((".xml", ".rels")):
                        ElementTree.fromstring(held.read(name))
            case ExportFormat.CSV | ExportFormat.TSV:
                held = zipfile.ZipFile(io.BytesIO(body))
                between = "," if form is ExportFormat.CSV else "\t"
                for name in held.namelist():
                    rows = list(csv.reader(io.StringIO(held.read(name).decode("utf-8-sig")), delimiter=between))
                    self.assertEqual(len({len(row) for row in rows}), 1, name)
            case ExportFormat.JSON:
                json.loads(body)
            case ExportFormat.YAML:
                yaml.safe_load(body)
            case _:
                self.assertTrue(body.decode().strip())

    def test_every_format_opens_for_every_kind_of_group(self) -> None:
        named = [learner(at, (0.1 * at, 0.5, 1), name=f"{LONG} {at}", project="two") for at in range(1, 5)]
        groups = {"three": reports(), "one": reports(THREE[:1]), "nobody": reports([]), "no history": reports(repos={}), "long names": reports(named)}
        for about, source in groups.items():
            for form in FILES:
                for lang in Lang:
                    with self.subTest(about, form=form, lang=lang):
                        self.opened(form, self.body(form, source, lang=lang))

    def test_every_format_opens_for_a_person(self) -> None:
        for key, source in (("one--learner-1", reports()), ("one--learner-3", reports()), ("one--learner-1", reports([learner(1, (1, 1, 1), name=LONG)], {}))):
            for form in FILES:
                for lang in Lang:
                    with self.subTest(key, form=form, lang=lang):
                        self.opened(form, self.body(form, source, DigestName.STUDENT, key, lang))

    def test_a_file_says_the_same_as_the_page(self) -> None:
        page = asked(reports())
        saved = json.loads(self.body(ExportFormat.JSON, reports()))
        self.assertEqual({key: value for key, value in saved.items() if key != "made"}, page)
        word = zipfile.ZipFile(io.BytesIO(self.body(ExportFormat.DOCX, reports()))).read("word/document.xml").decode()
        text, web = self.body(ExportFormat.MD, reports()).decode(), self.body(ExportFormat.HTML, reports()).decode()
        for said in (page["says"], page["more"], *(one["says"] for one in page["parts"] if one.get("says"))):
            for file in (word, text, web):
                self.assertIn(said, file)

    def test_a_book_has_a_sheet_for_each_part(self) -> None:
        book = zipfile.ZipFile(io.BytesIO(self.body(ExportFormat.XLSX, reports())))
        names = re.findall(r'<sheet name="([^"]+)"', book.read("xl/workbook.xml").decode())
        self.assertEqual((len(names), len(set(names))), (len(asked(reports())["parts"]) + 1,) * 2)

    def test_a_large_group_goes_on_over_the_pages(self) -> None:
        many = reports([learner(at, (at / 70, 0.5, 1)) for at in range(1, 71)])
        self.assertGreater(self.pages(self.body(ExportFormat.PDF, many)), self.pages(self.body(ExportFormat.PDF, reports())))
        self.assertLessEqual(self.pages(self.body(ExportFormat.PDF, reports())), 3)
        self.assertLessEqual(self.pages(self.body(ExportFormat.PDF, reports(), DigestName.STUDENT, "one--learner-2")), 2)

    def pages(self, body: bytes) -> int:
        return len(re.findall(rb"/Type /Page\b", body))

    def test_a_text_from_a_repo_stays_a_text(self) -> None:
        source = reports([learner(1, (0, 0, 0), name="=1+1 <b>")])
        self.assertIn("&lt;b&gt;", self.body(ExportFormat.HTML, source).decode())
        held = zipfile.ZipFile(io.BytesIO(self.body(ExportFormat.CSV, source)))
        people = next(name for name in held.namelist() if name.endswith("people.csv"))
        self.assertIn("'=1+1", held.read(people).decode("utf-8-sig"))


if __name__ == "__main__":
    unittest.main()
