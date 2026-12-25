"""A file that is broken or half written costs only itself, whichever it is and whenever it breaks."""

from __future__ import annotations

import json
import os
import shutil
import tempfile
import unittest
from collections.abc import Callable
from datetime import datetime
from pathlib import Path
from typing import Any, Final
from unittest import mock

import config
import submissions
from app.contracts import Json
from app.enums import CacheStore, Lang, PageName
from app.modules.search.service import Index
from app.modules.site.saved import LENT
from app.modules.site.source import Source
from app.settings import RESOURCES, ROOT, Settings
from app.support.answers import Texts, pack
from app.support.journal import MASK
from app.support.reading import READER, files_changed
from app.support.stores import Memory, Store

CONFIG: Final = ("scoring.yml", "guide.yml", "settings.conf", "stacks.yml", "site/glossary.json", "site/how-it-works.json")
ANSWERED: Final = tuple(page for page in PageName if page not in {PageName.ACTIVITY, PageName.GROWTH, PageName.PAST, PageName.HOST})
"""Without a copy of the repos and without the code host."""


def learner(name: str, /, **changed: object) -> Json:
    marks = [{"key": "test", "status": "pass", "share": 1.0, "earned": 20.0, "marks": 20.0, "detail": "12 passed"}]
    checks = {"test": {"status": "pass", "detail": "12 passed", "items": [{"name": "python", "status": "pass"}]}}
    return {
        "id": name, "name": f"Name of {name} (N-1)", "repo": f"acme/{name}", "commit": "3f9c1ab", "project": "one",
        "stacks": [{"stack": "python", "path": "."}], "passed": True, "earned": 20.0, "total": 20.0, "percent": 100.0, "band": "Excellent",
        "marks": marks, "checks": checks, "quality_parts": {}, **changed,
    }  # fmt: skip


def refuse(name: str) -> None:
    raise AssertionError(f"{name} is not JSON a browser reads")


class Site(unittest.TestCase):
    """A small repo of invented data, with this app's own words and settings."""

    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.root = Path(box.name).resolve()
        self.resources = self.root / "codes" / "backend" / "resources"
        shutil.copytree(RESOURCES, self.resources, ignore=shutil.ignore_patterns("fonts"))
        for name in CONFIG:
            self.write(f"config/{name}", (ROOT / "config" / name).read_text(encoding="utf-8"))
        for key, people in (("hr", ("learner-1", "learner-2")), ("crm", ("learner-3",))):
            self.write(f"modules/{key}/module.yml", f"title: {key.upper()}\nweek: Week 1\nprojects:\n  one: First\n")
            self.write(f"modules/{key}/guide.yml", "stories:\n  - project: one\n    title: Leave\n    needs: [Ask for a day off]\n")
            entries = "".join(f"  - {{ name: {name}, repo: acme/{name}, project: one, track: code, stack: python }}\n" for name in people)
            self.write(f"modules/{key}/submissions.yml", f"submissions:\n{entries}")
            self.write(f"modules/{key}/site.json", self.results(key, [learner(name) for name in people]))
        self.write("modules/hr/reports/learner-1.md", "# Report\nছুটি\n")
        self.point_at_it()

    def point_at_it(self) -> None:
        folder = self.resources / "config"
        for place, value in (
            ("app.modules.site.source.ROOT", self.root),
            ("app.modules.site.saved.ROOT", self.root),
            ("app.support.reading.ROOT", self.root),
            ("app.support.answers.RESOURCES", self.resources),
            ("app.support.said.RESOURCES", self.resources),
            ("app.support.codehost.FILE", folder / "hosts.yml"),
            ("app.support.tech.FILE", folder / "tech.yml"),
            ("app.support.languages.RULES", folder / "activity.yml"),
            ("app.support.glossary.FILE", folder / "glossary.yml"),
            ("app.support.glossary.TOOLS", folder / "ai-tools.yml"),
            ("app.modules.site.how.RESOURCES", self.resources),
        ):
            self.patch(mock.patch(place, value))
        self.patch(mock.patch.object(submissions, "MODULES", self.root / "modules"))
        self.patch(mock.patch.object(config, "DEFAULTS", self.root / "config" / "settings.conf"))
        for script, name, _ in LENT:
            self.patch(mock.patch.object(script, name, getattr(script, name)))
        self.addCleanup(self.forget)
        self.addCleanup(MASK.hide, "learners", [])
        self.forget()

    def patch(self, patch: Any) -> None:
        patch.start()
        self.addCleanup(patch.stop)

    @staticmethod
    def forget() -> None:
        """As if the app had just been started."""
        READER.__init__()  # type: ignore[misc]
        files_changed()

    def write(self, path: str, text: str) -> Path:
        file = self.root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(text, encoding="utf-8")
        return file

    def halve(self, path: str) -> str:
        """Leaves the first half of a file, as a writer that was stopped does. Gives back the whole."""
        text = (self.root / path).read_text(encoding="utf-8")
        self.write(path, text[: len(text) // 2])
        return text

    @staticmethod
    def results(key: str, learners: list[Json]) -> str:
        about = {"key": key, "title": key.upper(), "week": "Week 1", "active": True, "projects": {"one": "First"}, "levels": {}, "scoring": {}}
        return json.dumps({**about, "updated": "2026-03-02T09:00:00Z", "run": "", "learners": learners})

    @staticmethod
    def source() -> Source:
        return Source(Settings.read({}), None, None, look_seconds=0)

    @staticmethod
    def read(source: Source, page: str, lang: Lang = Lang.EN) -> Any:
        answer = source.answer(page, lang)
        return json.loads(answer.body, parse_constant=refuse) if answer else None

    def people(self, source: Source) -> dict[str, list[str]]:
        return {module["key"]: [row["id"] for row in module["learners"]] for module in self.read(source, PageName.RESULTS)["modules"]}

    def faults(self, source: Source, lang: Lang = Lang.EN) -> dict[str, str]:
        return {fault["path"]: fault["why"] for fault in self.read(source, PageName.SITE, lang)["faults"]}


EVERYBODY: Final = {"crm": ["learner-3"], "hr": ["learner-1", "learner-2"]}


class ResultsTest(Site):
    def test_a_half_written_file_keeps_its_last_good_version_until_it_is_whole(self) -> None:
        source = self.source()
        self.assertEqual((self.people(source), self.faults(source)), (EVERYBODY, {}))
        version = self.read(source, PageName.SITE)["version"]
        whole = self.halve("modules/hr/site.json")
        with self.assertLogs("files", "WARNING") as told:
            self.assertEqual(self.people(source), EVERYBODY)
            self.assertEqual(self.faults(source), {"modules/hr/site.json": "Line 1 cannot be read. The last good version is shown."})
            said = "১ নম্বর লাইন পড়া যাচ্ছে না। আগের ভালো সংস্করণটা দেখানো হচ্ছে।"
            self.assertEqual(self.faults(source, Lang.BN), {"modules/hr/site.json": said})
        self.assertEqual(len(told.records), 1, "told once, not with every answer")
        self.assertNotEqual(self.read(source, PageName.SITE)["version"], version, "an open page reads it again")
        self.write("modules/hr/site.json", whole)
        self.assertEqual((self.people(source), self.faults(source)), (EVERYBODY, {}))

    def test_from_the_start_a_broken_module_leaves_the_others(self) -> None:
        self.halve("modules/hr/site.json")
        source = self.source()
        self.assertEqual(self.people(source), {"crm": ["learner-3"]})
        self.assertEqual(self.faults(source), {"modules/hr/site.json": "Line 1 cannot be read. What it says is left out."})
        self.assertTrue(source.ready())

    def test_a_module_that_is_over_comes_last_whatever_its_results_say(self) -> None:
        settings = (self.root / "modules/crm/module.yml").read_text(encoding="utf-8")
        self.write("modules/crm/module.yml", f"{settings}\nactive: false\n")
        self.assertEqual(list(self.people(self.source())), ["hr", "crm"])

    def test_a_module_that_was_handed_in_waits_for_its_first_check(self) -> None:
        self.assertEqual(self.read(self.source(), PageName.RESULTS)["waiting"], [])
        (self.root / "modules/hr/site.json").unlink()
        self.forget()
        source = self.source()
        self.assertEqual(self.people(source), {"crm": ["learner-3"]})
        waiting = self.read(source, PageName.RESULTS)["waiting"]
        self.assertEqual([(one["key"], one["people"]) for one in waiting], [("hr", 2)])

    def test_a_learner_that_does_not_fit_costs_nobody_else(self) -> None:
        parts: tuple[Json, ...] = ({"marks": 5}, {"marks": [5]}, {"checks": {"test": 7}}, {"stacks": [{}]}, {"name": ""})
        for wrong in ({"id": "learner-2"}, *(learner("learner-2", **part) for part in parts), 7, None):
            with self.subTest(wrong=str(wrong)[:60]):
                self.forget()
                self.write("modules/hr/site.json", self.results("hr", [wrong, learner("learner-1")]))  # type: ignore[list-item]
                source = self.source()
                self.assertEqual(self.people(source)["hr"], ["learner-1"])
                self.assertEqual(self.faults(source), {"modules/hr/site.json": "Entry 1 does not fit. What it says is left out."})

    def test_a_learner_that_breaks_later_stays_as_before(self) -> None:
        source = self.source()
        self.assertEqual(self.people(source), EVERYBODY)
        self.write("modules/hr/site.json", self.results("hr", [learner("learner-1", percent=50.0), learner("learner-2", marks=None)]))
        rows = {row["id"]: row["percent"] for module in self.read(source, PageName.RESULTS)["modules"] for row in module["learners"]}
        self.assertEqual(rows, {"learner-1": 50.0, "learner-2": 100.0, "learner-3": 100.0})
        self.assertEqual(self.faults(source), {"modules/hr/site.json": "Entry 2 does not fit. The last good version is shown."})

    def test_what_a_learner_lacks_is_filled_up(self) -> None:
        few: Json = {"id": "learner-1", "name": "One", "marks": [{"key": "test"}], "percent": float("nan"), "needs": None}
        self.write("modules/hr/site.json", self.results("hr", [few]))
        source = self.source()
        row = next(module for module in self.read(source, PageName.RESULTS)["modules"] if module["key"] == "hr")["learners"][0]
        self.assertEqual((row["repo"], row["percent"], row["needs"], row["checks"], row["passed"]), ("", 0, ["60% of the marks"], {}, False))
        self.assertEqual(row["marks"], [{"key": "test", "status": "missing", "share": 0, "earned": 0, "marks": 0, "detail": ""}])
        self.assertEqual(self.faults(source), {})

    def test_a_result_no_run_checked_again_keeps_its_own_date(self) -> None:
        counted = "2026-03-10T09:00:00Z"
        self.write("modules/hr/site.json", json.dumps({"updated": counted, "learners": [learner("learner-1"), learner("learner-2"), learner("learner-3")]}))
        for name, day in (("learner-1", "2026-03-08"), ("learner-2", "2026-03-12")):
            moment = datetime.fromisoformat(f"{day}T09:00:00Z").timestamp()
            os.utime(self.write(f"modules/hr/results/{name}.json", "{}"), (moment, moment))
        rows = next(module for module in self.read(self.source(), PageName.RESULTS)["modules"] if module["key"] == "hr")["learners"]
        found = {row["id"]: row["updated"] for row in rows}
        self.assertEqual(found, {"learner-1": "2026-03-08T09:00:00+00:00", "learner-2": "2026-03-10T09:00:00+00:00", "learner-3": counted})

    def test_a_wrong_part_of_a_modules_settings_costs_only_that_part(self) -> None:
        for part in ("projects: [one]\n", "scoring:\n  items: 7\n", "env: yes\n"):
            with self.subTest(part):
                self.forget()
                self.write("modules/hr/module.yml", f"title: HR\nweek: Week 1\n{part}")
                source = self.source()
                self.assertEqual(self.people(source), EVERYBODY)
                self.assertEqual([module["week"] for module in self.read(source, PageName.GUIDE)["modules"]], ["Week 1", "Week 1"])
                self.assertEqual(list(self.faults(source)), ["modules/hr/module.yml"])


    def test_a_wrong_part_of_the_guide_costs_only_that_part(self) -> None:
        for path, text in (("config/guide.yml", "title: Guide\ndocs: 5\nlinks: none\n"), ("modules/hr/guide.yml", "stories: 7\n")):
            with self.subTest(path):
                self.forget()
                whole = (self.root / path).read_text(encoding="utf-8")
                self.write(path, text)
                source = self.source()
                guide = self.read(source, PageName.GUIDE)
                self.assertEqual([[story["project"] for story in module["stories"]] for module in guide["modules"]], [["one"], ["one"]])
                self.assertEqual((self.people(source), list(self.faults(source))), (EVERYBODY, [path]))
                self.write(path, whole)


class LockTest(Site):
    def setUp(self) -> None:
        super().setUp()
        self.good = (self.root / "modules/hr/submissions.yml").read_text(encoding="utf-8")
        self.write("modules/hr/module.yml", "title: HR\nweek: Week 1\nlock: 2026-03-10\nprojects:\n  one: First\n")

    def locks(self, source: Source) -> dict[str, str]:
        self.assertEqual(self.people(source), EVERYBODY)
        return dict(source._locks.learners)

    def test_an_entry_nobody_can_read_costs_no_other_its_lock_date(self) -> None:
        for wrong in ("only a name", "{ name: learner-9, env: 5 }", "{ name: learner-9, parts: [7] }"):
            with self.subTest(wrong):
                self.forget()
                self.write("modules/hr/submissions.yml", f"submissions:\n  - {wrong}\n" + self.good.partition("\n")[2])
                source = self.source()
                self.assertEqual(self.locks(source), dict.fromkeys(("hr--learner-1", "hr--learner-2"), "2026-03-10T23:59:59+06:00"))
                self.assertEqual(self.faults(source), {"modules/hr/submissions.yml": "Entry 1 does not fit. What it says is left out."})

    def test_a_date_that_does_not_exist_costs_only_itself(self) -> None:
        self.write("modules/hr/submissions.yml", self.good.replace("stack: python }", "stack: python, lock: 2026-02-31 }", 1))
        source = self.source()
        self.assertEqual((len(self.locks(source)), self.faults(source)), (2, {}))

    def test_the_dates_stay_when_the_settings_are_cut_short(self) -> None:
        source = self.source()
        before = self.locks(source)
        self.assertEqual(len(before), 2)
        whole = (self.root / "config/settings.conf").read_text(encoding="utf-8")
        self.write("config/settings.conf", whole.partition("LOCK_ZONE")[0])
        self.assertEqual((self.locks(source), list(self.faults(source))), (before, ["config/settings.conf"]))


class AnyFileTest(Site):
    def every_answer(self, source: Source) -> list[Any]:
        index = Index(Store(CacheStore.MEMORY, Memory), source, Texts(Settings.read({})), Settings.read({}))
        pages = [self.read(source, page, lang) for page in ANSWERED for lang in Lang]
        self.assertTrue(all(pages))
        return [*pages, *(json.loads(index.answer(lang).body)["lines"] for lang in Lang)]

    def test_the_site_stands_whichever_file_is_cut_in_two_before_the_start(self) -> None:
        files = [path.relative_to(self.root).as_posix() for path in sorted(self.root.rglob("*.*")) if path.is_file()]
        self.assertGreater(len(files), 20)
        for name in files:
            with self.subTest(name):
                self.forget()
                whole = self.halve(name)
                try:
                    source = self.source()
                    self.every_answer(source)
                    self.assertTrue(source.ready())
                    self.assertLessEqual(set(self.faults(source)), {name}, "nothing else is blamed")
                finally:
                    self.write(name, whole)

    def test_nothing_changes_for_the_reader_when_one_is_cut_in_two_later(self) -> None:
        source = self.source()
        before = self.every_answer(source)
        said = [f"codes/backend/resources/lang/{name}" for name in ("bn.json", "en.json", "bn.text.json", "bn.said.yml")]
        rules = ("config/guide.yml", "config/scoring.yml", "config/site/glossary.json")
        for name in (*rules, "modules/hr/site.json", "modules/hr/guide.yml", "modules/hr/submissions.yml", *said):
            with self.subTest(name):
                self.write(name, (whole := self.halve(name))[: len(whole) // 2] + "\n\t{")
                self.assertEqual(list(self.faults(source)), [name])
                self.assertEqual([self.steady(one) for one in self.every_answer(source)], [self.steady(one) for one in before])
                self.write(name, whole)
                self.assertEqual(self.faults(source), {})

    @staticmethod
    def steady(page: Any) -> Any:
        return {key: value for key, value in page.items() if key not in {"version", "faults"}} if isinstance(page, dict) else page


class LanguageTest(Site):
    def test_what_bangla_lacks_is_there_in_english(self) -> None:
        said = json.loads((self.resources / "lang" / "bn.json").read_text(encoding="utf-8"))
        english = json.loads((self.resources / "lang" / "en.json").read_text(encoding="utf-8"))
        gone = said.pop("fault.open")
        (self.resources / "lang" / "bn.json").write_text(json.dumps(said), encoding="utf-8")
        shown = self.read(self.source(), PageName.LANG, Lang.BN)
        self.assertEqual((shown["fault.open"], set(shown)), (english["fault.open"], set(english)))
        self.assertNotEqual(shown["fault.shape"], english["fault.shape"])
        self.assertNotEqual(gone, english["fault.open"])

    def test_the_site_speaks_when_one_language_is_lost(self) -> None:
        for lang in Lang:
            with self.subTest(lang.value):
                self.forget()
                path = f"codes/backend/resources/lang/{lang}.json"
                whole = self.halve(path)
                self.assertTrue(self.read(self.source(), PageName.LANG, lang)["fault.open"])
                self.assertEqual(list(self.faults(self.source(), lang)), [path])
                self.write(path, whole)


class DocumentTest(Site):
    def test_a_report_with_lost_letters_is_shown_and_its_learner_is_not_named(self) -> None:
        (self.root / "modules/hr/reports/learner-1.md").write_bytes("# Report\nছুটি".encode()[:-1])
        source = self.source()
        with self.assertLogs("files", "WARNING") as told:
            doc = self.read(source, "report/hr/learner-1")
        self.assertTrue(doc["text"].startswith("# Report\nছুট"))
        self.assertIn("\ufffd", doc["text"])
        self.assertEqual(self.faults(source), {"modules/hr/reports": "Line 2 cannot be read. A mark stands where a letter is lost."})
        self.assertNotIn("learner-1", str([vars(record) for record in told.records]).replace(str(self.root), ""))

    def test_a_report_nobody_has_is_no_fault(self) -> None:
        source = self.source()
        self.assertEqual([self.read(source, name) for name in ("report/hr/learner-2", "report/hr/nobody", "report/x/learner-1")], [None, None, None])
        self.assertEqual(self.faults(source), {})


class SourceTest(Site):
    def test_the_files_are_looked_at_once_in_a_while(self) -> None:
        source = Source(Settings.read({}), None, None, look_seconds=60)
        self.assertEqual(self.people(source), EVERYBODY)
        shutil.rmtree(self.root / "modules" / "crm")
        self.assertEqual(self.people(source), EVERYBODY)
        self.assertEqual(self.people(self.source()), {"hr": EVERYBODY["hr"]})

    def test_a_page_that_breaks_stays_as_it_was(self) -> None:
        source = self.source()
        before = self.read(source, PageName.HOW)

        def breaks(_: Lang) -> Json:
            raise KeyError("facts")

        pages: dict[str, Callable[[Lang], Json | None]] = {**source._pages, PageName.HOW: breaks}
        source._pages = pages
        self.write("README.md", "# New\n")
        with self.assertLogs("site", "ERROR"):
            self.assertEqual(self.read(source, PageName.HOW), before)
        with self.assertRaises(KeyError):
            self.read(source, PageName.HOW, Lang.BN)

    def test_the_log_is_told_whom_to_hide(self) -> None:
        self.source().warm()
        line = "learner-1, acme/learner-1, acme__learner-1.git, acme%2Flearner-1, name of LEARNER-2 (N-1) and Name of learner-3"
        self.assertNotRegex(MASK(line).lower(), "learner|acme")

    def test_no_answer_holds_what_a_browser_cannot_read(self) -> None:
        body = pack({"share": float("nan"), "most": float("inf"), "half": "\ud83d", "whole": "ছুটি"}).body
        self.assertEqual(json.loads(body, parse_constant=refuse), {"share": None, "most": None, "half": "?", "whole": "ছুটি"})


if __name__ == "__main__":
    unittest.main()
