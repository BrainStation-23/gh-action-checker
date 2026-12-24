"""What breaks in one part of an answer leaves the others: no question ends in a 500, and the missing part is named."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path
from typing import Final
from unittest import mock

from app.enums import RepoState
from app.modules.activity.git import GitCopy
from app.modules.activity.reader import AI, CODE, GROWN, WORK, RepoReader
from app.modules.activity.service import _grown, _listed, _shown
from app.support.journal import NUMBER, Journal
from app.support.parts import Parts
from asking import ask
from little_site import little_site
from test_activity import REPO, Repo

READER: Final = "app.modules.activity.reader"
BREAKS: Final = {
    f"{READER}.AiReader.look": {*AI, "tokens", "signed"},
    f"{READER}.describe": set(WORK),
    f"{READER}.count_files": set(CODE),
    f"{READER}.built_with": {"tech"},
    f"{READER}.check_claims": {"claims"},
    f"{READER}.estimate": {"tokens"},
    f"{READER}.grow": set(GROWN),
}
"""Each count of a repo that can trip over what is odd in it, and what the answer lacks then."""


def broken() -> mock.Mock:
    return mock.Mock(side_effect=RuntimeError("an odd repo"))


class PartsTest(unittest.TestCase):
    def test_a_part_that_breaks_is_named_with_its_number(self) -> None:
        parts = Parts(Journal("test"), "test")
        with self.assertLogs("test", "ERROR") as told:
            found = (parts.take(("one",), lambda: 1, 0), parts.take(("two", "three"), broken(), 0))
        self.assertEqual(found, (1, 0))
        self.assertEqual(set(parts.broken), {"two", "three"})
        number = parts.broken["two"]
        self.assertRegex(number, NUMBER)
        self.assertEqual(told.records[0].__dict__["told"]["request_id"], number)

    def test_a_whole_answer_names_nothing(self) -> None:
        self.assertEqual(Parts(Journal("test"), "test").named(), {})


class RepoPartsTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        repo = Repo(Path(box.name))
        repo.commit("feat: leave form", {"README.md": "# Leave\n", "api/main.py": "print(1)\n"}, "2026-03-02T10:00:00+06:00")
        self.copy = GitCopy(Path(box.name), REPO, 30)
        self.reader = RepoReader.from_files()

    def test_each_count_stands_without_the_others(self) -> None:
        whole = self.reader.read(self.copy, "", "")
        self.assertNotIn("broken", whole)
        for place, lacks in BREAKS.items():
            with self.subTest(place), mock.patch(place, broken()), self.assertLogs("activity", "ERROR"):
                found = self.reader.read(self.copy, "", "")
                self.assertEqual(set(found["broken"]), lacks)
                self.assertEqual(set(whole) - set(found), lacks)
                self.assertEqual(found["commits"], 1)

    def test_a_repo_that_lacks_a_count_is_no_zero_beside_the_others(self) -> None:
        found = {"state": RepoState.READY.value, "commits": 1, "broken": {"claims": "1" * 16}}
        self.assertEqual(_listed(_shown(found), 10), {"state": "failed", "broken": {"claims": "1" * 16}})
        only_growth = {**found, "broken": {"growth": "1" * 16, "grown": "1" * 16}}
        self.assertEqual((_shown(only_growth)["broken"], _grown(only_growth)["state"], _grown(found)["state"]), ({}, "failed", "ready"))


class NoFaultTest(unittest.TestCase):
    def test_a_part_of_a_drawn_report_that_breaks_is_said_to_be_missing(self) -> None:
        with little_site() as site, mock.patch("app.modules.reports.digests.group._scale", broken()):
            status, headers, said = ask(site.app(""), "/api/digests/group")
        self.assertEqual(status, 200)
        self.assertNotIn("people", [part["key"] for part in said["parts"]])
        self.assertIn(headers["x-request-id"], said["left"][-1])

    def test_the_site_itself_stands_without_its_extras(self) -> None:
        for name in ("looks", "languages", "glossary"):
            with self.subTest(name), little_site() as site, mock.patch(f"app.modules.site.source.{name}", broken()):
                status, _, said = ask(site.app(""), "/api/site")
                self.assertEqual((status, "faults" in said), (200, True))

    def test_an_answer_nobody_can_make_is_no_500(self) -> None:
        with little_site() as site:
            status, headers, said = ask(site.app("broke"), "/api/site")
        self.assertEqual((status, said), (503, {"detail": "broke", "fault": headers["x-request-id"]}))


if __name__ == "__main__":
    unittest.main()
