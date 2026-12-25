"""Which commit wrote the lines a check named: read from a small repo made here."""

from __future__ import annotations

import json
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path
from typing import Any

from app.contracts import Asking, Json, NamedPlace, RepoRef, Share
from app.enums import RepoPart
from app.modules.activity.git import GitCopy
from app.modules.activity.reader import RepoReader
from app.modules.activity.service import Activity
from app.modules.site.places import places_of
from app.settings import Settings
from test_activity import REPO, Repo

FIRST, SECOND, THIRD, LAST = (f"2026-03-0{day}T09:00:00+06:00" for day in range(2, 6))
START = "one = 1\ntwo = eval(text)\nthree = 3\n"


def _row(details: tuple[str, ...] = (), parts: Json | None = None) -> Json:
    return {"marks": [{"detail": detail} for detail in details], "quality_parts": parts or {}}


class PlacesTest(unittest.TestCase):
    def test_the_first_places_of_every_rule_are_read(self) -> None:
        rules = [{"name": "Log injection", "places": ["api/a b.py:7", "api/c.py", "api/d.py:0"]}]
        self.assertEqual(places_of(_row(parts={"codeql-python": {"rules": rules}, "lint": {"detail": ""}})), (NamedPlace("api/a b.py", 7, "Log injection"),))

    def test_a_line_in_the_words_of_a_mark_is_read_once(self) -> None:
        detail = "2 found: csharp-sqli in src/Db.cs:12; generic-api-key in web/a.ts:3 (commit abc1234) and 4 more; csharp-sqli in src/Db.cs:12"
        wanted = (NamedPlace("src/Db.cs", 12, "csharp-sqli"), NamedPlace("web/a.ts", 3, "generic-api-key", "abc1234"))
        self.assertEqual(places_of(_row((detail, detail))), wanted)

    def test_what_names_no_line_is_left_out(self) -> None:
        for detail in ("", "missing-user in Dockerfile:None", "x 1.0 needs 1.1 (CVE-1, a/pom.xml)", "no test was found", "npm run build: failed in 3:20"):
            self.assertEqual(places_of(_row((detail,))), (), detail)

    def test_parts_of_another_shape_stop_nothing(self) -> None:
        for parts in ({"a": None}, {"a": {"rules": ["x"]}}, {"a": {"rules": [{"places": None}]}}, {"a": {"rules": [{"places": [5]}]}}):
            self.assertEqual(places_of(_row(parts=parts)), ())


class OriginsTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.folder = Path(box.name)
        repo = Repo(self.folder)
        repo.commit("feat: start", {"api/main.py": START, "api/key.py": "key = 'abc'\n"}, FIRST)
        repo.commit("feat: more", {"api/more.py": "a = 1\nb = 2\n", "week-2/own.py": "c = 3\n"}, SECOND)
        repo.commit("style: indent", {"api/main.py": "one = 1\ntwo  =  eval(text)\nthree = 4\n"}, THIRD)
        repo.commit("fix: no key", {"api/key.py": "key = ''\n"}, LAST)
        self.copy = GitCopy(self.folder, REPO, 20)
        self.shas = self.copy.run("log", "--reverse", "--format=%H").split()

    def look(self, *named: NamedPlace, **more: Any) -> Json:
        activity = Activity(replace(Settings.read({}), activity_dir=self.folder), RepoReader.from_files())
        activity.follow([RepoRef("learner-1", REPO, self.shas[-1], named=named, **more)])
        found = activity.look("learner-1", RepoPart.ORIGINS, Asking())
        assert found
        data: Json = json.loads(found.body)
        return data

    def test_the_commit_with_the_most_places_stands_first(self) -> None:
        found = self.look(NamedPlace("api/main.py", 3, "r"), NamedPlace("api/more.py", 1, "r"), NamedPlace("api/more.py", 2, "s"))
        self.assertEqual([(row["sha"], row["title"], len(row["places"])) for row in found["commits"]], [(self.shas[1], "feat: more", 2), (self.shas[2], "style: indent", 1)])
        self.assertEqual((found["named"], found["lost"]), (3, 0))
        self.assertEqual(found["commits"][1]["places"], [{"path": "api/main.py", "line": 3, "rule": "r", "past": False}])

    def test_new_white_space_does_not_take_a_line_over(self) -> None:
        self.assertEqual(self.look(NamedPlace("api/main.py", 2, "eval"))["commits"][0]["sha"], self.shas[0])

    def test_two_findings_on_one_line_are_two(self) -> None:
        self.assertEqual(len(self.look(NamedPlace("api/more.py", 1, "r"), NamedPlace("api/more.py", 1, "s"))["commits"][0]["places"]), 2)

    def test_a_secret_keeps_the_commit_the_check_named(self) -> None:
        found = self.look(NamedPlace("api/key.py", 1, "generic-api-key", self.shas[0][:7]))
        self.assertEqual((found["commits"][0]["sha"], found["commits"][0]["places"][0]["past"]), (self.shas[0], True))

    def test_what_cannot_be_followed_is_counted(self) -> None:
        found = self.look(NamedPlace("api/gone.py", 1, "r"), NamedPlace("api/more.py", 99, "r"), NamedPlace("api/key.py", 1, "k", "fffffff"), NamedPlace("--help", 1, "r"))
        self.assertEqual(found, {"commits": [], "named": 4, "lost": 4})

    def test_a_path_inside_the_folder_of_a_module_is_found(self) -> None:
        found = self.look(NamedPlace("own.py", 1, "r"), share=Share("main", "week-2"))
        self.assertEqual(found["commits"][0]["sha"], self.shas[1])

    def test_without_a_finding_there_is_nothing(self) -> None:
        self.assertEqual(self.look(), {"commits": [], "named": 0, "lost": 0})
