"""The search index: what it holds, where each line leads, and that it is made again only for new data."""

from __future__ import annotations

import gzip
import json
import unittest
from unittest import mock

from app.contracts import Json
from app.enums import CacheStore, DocumentFormat, DocumentName, ExportFormat, Lang, SearchGroup
from app.modules.search.lines import _headings, slug
from app.modules.search.service import Index
from app.settings import Settings
from app.support.answers import Texts
from app.support.people import person
from app.support.stores import Memory, Store
from app.support.tech import looks

GUIDE: Json = {
    "modules": [
        {
            "key": "hr",
            "title": "HR",
            "stories": [{"project": "p1", "title": "Leave", "who": "Staff", "needs": ["Ask for a day off", {"text": "ছুটির তালিকা", "example": "ঈদ"}]}],
            "common": ["Push every day"],
            "rules": {"must": ["Write tests"]},
        }
    ],
    "rules": {"must_not": ["Commit a key"]},
    "path": [{"title": "Plan", "text": "Write it down"}],
    "paper": {"instructions": [{"group": "Hand in", "items": ["Share the link"]}], "words": [{"term": "SRS", "means": "What to build"}]},
    "docs": {"readme": {"text": "# Setup\n## First run\n```\n# not a heading\n```\n## First run\n"}},
}


class Library:
    def __init__(self) -> None:
        self.mark = "one"
        self.name = "অনন্যা (L-1)"

    def version(self) -> str:
        return self.mark

    def library(self, lang: Lang) -> tuple[str, Json]:
        learner = {
            "id": "learner-1", "name": self.name, "repo": "acme/shop", "project": "p1", "band": "Good", "percent": 81.5, "passed": True,
            "stacks": [{"stack": "node", "path": "api"}],
        }  # fmt: skip
        scoring = {"items": [{"key": "test", "title": "Unit tests", "category": "must", "marks": 10}], "categories": {"must": {"title": "Must"}}}
        return self.mark, {
            "modules": [{"key": "hr", "title": "HR", "projects": {"p1": "Level 1: Leave, with a calendar"}, "scoring": scoring, "learners": [learner]}],
            "guide": GUIDE,
            "stops": {"scan": {"title": "Scan", "what": "Reads", "steps": ["Clone"]}},
            "terms": [{"term": "CI", "kind": "idea", "what": "Runs checks"}],
            "icons": {"items": {}},
            "techs": looks({"node", "postgresql"}, lang),
            "built": {"learner-1": [{"key": "postgresql"}]},
        }


class SearchTest(unittest.TestCase):
    def setUp(self) -> None:
        self.kept = Memory()
        self.store = Store(CacheStore.MEMORY, lambda: self.kept)
        self.library = Library()

    def lines(self, lang: Lang = Lang.EN) -> list[Json]:
        settings = Settings.read({})
        index = Index(self.store, self.library, Texts(settings), settings)
        lines: list[Json] = json.loads(gzip.decompress(index.answer(lang).packed))["lines"]
        return lines

    def test_people_modules_and_instructions_are_all_there(self) -> None:
        lines = self.lines()
        self.assertEqual({line["group"] for line in lines}, {group.value for group in SearchGroup})
        who = next(line for line in lines if line["group"] == "learners")
        self.assertEqual((who["title"], who["href"], who["percent"]), ("অনন্যা", "/learner/learner-1", 81.5))
        self.assertIn("PostgreSQL", who["more"])
        paper = [line for line in lines if line["group"] == "instructions"]
        self.assertEqual({line["title"] for line in paper}, {"Ask for a day off", "ছুটির তালিকা", "Share the link", "Push every day"})
        self.assertTrue(all(line["href"].startswith("/paper") and line["sought"] for line in paper))

    def test_with_two_modules_every_line_says_which(self) -> None:
        self.assertFalse([line for line in self.lines() if line["group"] in ("learners", "items", "stacks") and "HR" in line["note"]], "one module says nothing")
        tag, data = self.library.library(Lang.EN)
        again = {**data["modules"][0], "key": "crm", "title": "CRM", "learners": [{**data["modules"][0]["learners"][0], "id": "learner-2"}]}
        words = {"key": "crm", "title": "CRM", "stories": [], "words": [{"term": "Lead", "means": "Someone who may buy"}]}
        both = {**data, "modules": [*data["modules"], again], "guide": {**data["guide"], "modules": [*data["guide"]["modules"], words]}}
        with mock.patch.object(self.library, "library", return_value=(tag, both)):
            lines = self.lines()
        told = {group: {line["note"].split(" · ")[1 if group == "learners" else 0] for line in lines if line["group"] == group} for group in ("learners", "items", "stacks")}
        self.assertEqual(told, dict.fromkeys(("learners", "items", "stacks"), {"HR", "CRM"}))
        self.assertEqual({line["title"]: line["href"] for line in lines if line["title"] in ("SRS", "Lead")}, {"SRS": "/paper", "Lead": "/paper?module=crm"})

    def test_a_page_line_leads_to_a_page_there_is(self) -> None:
        places = {line["href"].split("?")[0] for line in self.lines() if line["group"] in {"modules", "stacks", "items"}}
        self.assertIn("/results", places)
        self.assertNotIn("/", places)

    def test_every_line_has_a_key_of_its_own(self) -> None:
        for lang in Lang:
            keys = [line["key"] for line in self.lines(lang)]
            self.assertEqual(len(keys), len(set(keys)))

    def test_the_api_and_the_settings_are_found_where_their_page_is_on(self) -> None:
        lines = self.lines()
        run = next(line for line in lines if line["key"] == "api/runs_newest")
        self.assertEqual((run["note"], run["href"]), ("GET /api/runs/learner-1", "/endpoints?at=runs_newest"))
        port = next(line for line in lines if line["key"] == "env/AUTO_SYNC")
        self.assertEqual((port["title"], port["sought"]), ("AUTO_SYNC", "AUTO_SYNC"))
        off = Settings.read({"API_DOCS": "off"})
        kept = json.loads(Index(Store(CacheStore.MEMORY, Memory), self.library, Texts(off), off).answer(Lang.EN).body)["lines"]
        self.assertFalse([line for line in kept if line["group"] in ("addresses", "settings")])

    def test_every_file_of_a_module_can_be_saved(self) -> None:
        for lang in Lang:
            files = {line["file"]: line for line in self.lines(lang) if line["group"] == "files"}
            papers = {f"/api/documents/{name}/file.{form}?module=hr" for name in DocumentName for form in DocumentFormat}
            drawn = {f"/api/digests/group/file.{form}?of=hr" for form in ExportFormat}
            self.assertEqual(set(files), papers | drawn)
            self.assertTrue(all("pdf" in line["more"] for address, line in files.items() if ".pdf?" in address))
            self.assertFalse([line for line in files.values() if "href" in line])

    def test_a_heading_keeps_a_sign_that_is_part_of_its_last_word(self) -> None:
        self.assertEqual(list(_headings("# C#\n## Use F# ##\n### Closed ###  \n")), [(1, "C#"), (2, "Use F#"), (3, "Closed")])

    def test_a_heading_leads_to_its_place(self) -> None:
        found = [line["href"] for line in self.lines() if line["group"] == "documents"]
        self.assertEqual(found, ["/docs/readme", "/docs/readme#first-run", "/docs/readme#first-run-1"])
        self.assertEqual(slug("Which rule, and ছুটি?"), "which-rule-and-ছুটি")

    def test_what_was_kept_is_used_until_the_data_changes(self) -> None:
        self.lines()
        mark = self.store.get("search", "en")["mark"]
        self.store.put("search", "en", {"mark": mark, "lines": [{"title": "as kept"}]})
        self.assertEqual(self.lines(), [{"title": "as kept"}])
        self.library.mark, self.library.name = "two", "Babul (L-1)"
        self.assertIn("Babul", [line["title"] for line in self.lines()])
        self.assertNotEqual(self.store.get("search", "en")["mark"], mark)

    def test_something_broken_is_made_again(self) -> None:
        self.kept.write("search", "en", "{half", 0)
        self.assertTrue(self.lines())
        self.assertTrue(self.store.get("search", "en")["lines"])

    def test_the_last_index_is_given_while_the_data_cannot_be_read(self) -> None:
        settings = Settings.read({})
        index = Index(self.store, self.library, Texts(settings), settings)
        known = index.answer(Lang.EN)
        self.library.mark = "two"
        del self.library.name
        with self.assertLogs("search", "ERROR"):
            self.assertEqual(index.answer(Lang.EN), known)


class PersonTest(unittest.TestCase):
    def test_a_repos_name_is_not_part_of_a_persons(self) -> None:
        self.assertEqual(person("অনন্যা রায় (L-1) Shop App", "acme/shop-app"), "অনন্যা রায় (L-1)")
        self.assertEqual(person("Babul (L-2)", "acme/shop"), "Babul (L-2)")
        self.assertEqual(person("Babul (L-2) old-shop", "acme/new-crm"), "Babul (L-2)")
        self.assertEqual(person("Chitra (L-3) Roy", "acme/shop"), "Chitra (L-3) Roy")


if __name__ == "__main__":
    unittest.main()
