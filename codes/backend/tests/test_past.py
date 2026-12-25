"""Why marks changed, on an invented history of the checker's own repo: no network, no learner data."""

from __future__ import annotations

import json
import tempfile
import unittest
from collections.abc import Mapping
from dataclasses import dataclass, field, replace
from pathlib import Path
from typing import Any, Final
from unittest import mock

from app.contracts import Json
from app.enums import Lang, RepoState, ShiftCause
from app.modules.activity.git import GitError
from app.modules.activity.past import Past
from app.settings import Settings
from test_activity import Repo

OWN: Final = "acme/shop"
ONE: Final = "shop--one"
TWO: Final = "shop--two"
RULES: Final[Mapping[str, int]] = {"test": 20, "lint": 80}


@dataclass
class Row:
    test: int
    lint: int = 80
    commit: str = "a" * 40
    branch: str = "main"

    def json(self, learner: str, rules: Mapping[str, int]) -> Json:
        earned = {"test": self.test, "lint": self.lint}
        marks = [
            {"key": key, "status": "pass" if earned[key] == most else "partial", "earned": earned[key], "marks": most, "detail": "All 1 checks passed"}
            for key, most in rules.items()
        ]
        total = sum(rules.values())
        percent = round(sum(earned.values()) / total * 100, 1)
        place = {"repo": "acme/one", "branch": self.branch, "folder": ""}
        return {"id": learner, "commit": self.commit, **place, "marks": marks, "earned": sum(earned.values()), "total": total, "percent": percent}


@dataclass
class History:
    """The checker's repo: every check is a commit, and so is every change of the checker."""

    folder: Path
    day: int = 0
    data: Json = field(default_factory=dict)

    def __post_init__(self) -> None:
        self.repo = Repo(self.folder)

    def _commit(self, title: str, files: dict[str, str]) -> None:
        self.day += 1
        self.repo.commit(title, files, f"2026-03-{self.day:02}T09:00:00+06:00")

    def results(self, rows: Mapping[str, Row], rules: Mapping[str, int] = RULES) -> Json:
        items = [{"key": key, "title": key.title(), "marks": most} for key, most in rules.items()]
        learners = [row.json(learner, rules) for learner, row in rows.items()]
        return {"key": "shop", "updated": f"2026-03-{self.day + 1:02}T03:00:00Z", "run": "", "scoring": {"items": items}, "learners": learners}

    def check(self, rows: Mapping[str, Row], rules: Mapping[str, int] = RULES, asked: str = "same", checked: tuple[str, ...] = (ONE, TWO)) -> None:
        self.data = self.results(rows, rules)
        saved = {f"modules/shop/results/{one}.json": json.dumps({"asked": asked, "day": self.day}) for one in checked if one in rows}
        self._commit("chore: update scoreboard", {"modules/shop/site.json": json.dumps(self.data), **saved})

    def change(self, title: str, path: str = "scripts/lint_check.py") -> None:
        self._commit(title, {path: f"{title}\n"})


class PastTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.folder = Path(box.name)
        self.history = History(self.folder)

    def past(self, now: Json | None = None) -> Past:
        past = Past(replace(Settings.read({}), activity_dir=self.folder), OWN)
        past.follow([now or self.history.data])
        return past

    def changes(self, learner: str = ONE, past: Past | None = None) -> list[Json]:
        read = past or self.past()
        if not past:
            read.read_kept()
        answer = read.one(learner, Lang.EN)
        assert answer
        found: list[Json] = json.loads(answer.body)["changes"]
        return found

    def causes(self, learner: str = ONE) -> list[list[str]]:
        return [change["causes"] for change in self.changes(learner)]

    def test_a_push_is_named_with_both_commits_and_what_moved(self) -> None:
        self.history.check({ONE: Row(10)})
        self.history.check({ONE: Row(20, commit="b" * 40)})
        newest, first = self.changes()
        self.assertEqual((newest["before"], newest["after"], newest["causes"]), (90.0, 100.0, [ShiftCause.PUSH]))
        self.assertEqual(newest["commits"], ["a" * 40, "b" * 40])
        self.assertEqual([(item["key"], item["points"], item["earned"]) for item in newest["items"]], [("test", 10.0, [10, 20])])
        self.assertEqual((first["before"], first["causes"]), (None, [ShiftCause.FIRST]))

    def test_a_check_that_moved_nothing_is_left_out(self) -> None:
        self.history.check({ONE: Row(10)})
        self.history.change("fix: read a report line by line")
        self.history.check({ONE: Row(10)})
        self.assertEqual(self.causes(), [[ShiftCause.FIRST]])

    def test_a_changed_checker_is_named_with_its_commits(self) -> None:
        self.history.check({ONE: Row(10)})
        self.history.change("fix: read a report line by line")
        self.history.change("docs: how to start", "README.md")
        self.history.check({ONE: Row(20)})
        newest = self.changes()[0]
        self.assertEqual(newest["causes"], [ShiftCause.CHECKER])
        self.assertEqual([one["said"] for one in newest["checker"]], ["fix: read a report line by line"])

    def test_a_change_counts_from_the_check_the_learner_really_had(self) -> None:
        """Only one of them was checked right after the change: the other meets it a check later."""
        self.history.check({ONE: Row(10), TWO: Row(10)})
        self.history.change("fix: read a report line by line")
        self.history.check({ONE: Row(20), TWO: Row(10)}, checked=(ONE,))
        self.history.check({ONE: Row(20), TWO: Row(20)}, checked=(TWO,))
        self.assertEqual(self.causes(ONE)[0], [ShiftCause.CHECKER])
        self.assertEqual(self.causes(TWO)[0], [ShiftCause.CHECKER])

    def test_other_marks_for_an_item_are_the_rules(self) -> None:
        self.history.check({ONE: Row(10)})
        self.history.check({ONE: Row(10, 60)}, {"test": 20, "lint": 60})
        self.assertEqual(self.causes()[0], [ShiftCause.MARKING])

    def test_everything_that_changed_at_once_is_named(self) -> None:
        self.history.check({ONE: Row(10)})
        self.history.change("fix: read a report line by line")
        self.history.check({ONE: Row(20, 60, commit="b" * 40)}, {"test": 20, "lint": 60})
        self.assertEqual(self.causes()[0], [ShiftCause.PUSH, ShiftCause.MARKING, ShiftCause.CHECKER])

    def test_another_branch_is_a_place_and_not_a_push(self) -> None:
        self.history.check({ONE: Row(10)})
        self.history.check({ONE: Row(20, commit="b" * 40, branch="dev")})
        self.assertEqual(self.causes()[0], [ShiftCause.PLACE])

    def test_another_setting_is_told_from_a_check_that_ended_differently(self) -> None:
        self.history.check({ONE: Row(10)})
        self.history.check({ONE: Row(20)})
        self.history.check({ONE: Row(10)}, asked="other")
        self.assertEqual(self.causes(), [[ShiftCause.PLACE], [ShiftCause.AGAIN], [ShiftCause.FIRST]])

    def test_results_that_are_only_here_have_no_cause_yet(self) -> None:
        self.history.check({ONE: Row(10)})
        past = self.past(self.history.results({ONE: Row(20)}))
        self.assertTrue(past.read_kept())
        self.assertEqual([change["causes"] for change in self.changes(past=past)], [[], [ShiftCause.FIRST]])

    def test_a_check_newer_than_the_files_here_is_not_shown(self) -> None:
        self.history.check({ONE: Row(10)})
        shown = self.history.data
        self.history.check({ONE: Row(20, commit="b" * 40)})
        past = self.past(shown)
        self.assertFalse(past.read_kept())
        self.assertEqual(len(self.changes(past=past)), 1)

    def test_one_broken_version_is_passed_over(self) -> None:
        self.history.check({ONE: Row(10)})
        self.history.change("chore: update scoreboard", "modules/shop/site.json")
        self.history.check({ONE: Row(20, commit="b" * 40)})
        self.assertEqual(self.causes(), [[ShiftCause.PUSH], [ShiftCause.FIRST]])

    def test_the_report_of_a_module_lists_who_moved(self) -> None:
        self.history.check({ONE: Row(10), TWO: Row(10)})
        self.history.check({ONE: Row(20, commit="b" * 40), TWO: Row(10)})
        past = self.past()
        past.read_kept()
        newest, first = past.report()["modules"]["shop"]
        self.assertEqual([(row["learner"], row["before"], row["after"]) for row in newest["learners"]], [(ONE, 90.0, 100.0)])
        self.assertEqual(len(first["learners"]), 2)

    def test_nobody_by_that_id(self) -> None:
        self.history.check({ONE: Row(10)})
        self.assertIsNone(self.past().one("nobody", Lang.EN))

    def _refreshed(self, past: Past, **how: Any) -> mock.Mock:
        with mock.patch("app.modules.activity.past.GitCopy.fetch", **how) as fetch:
            past.refresh(full=False)
        return fetch

    def test_the_host_is_asked_only_for_what_is_missing(self) -> None:
        self.history.check({ONE: Row(10)})
        self.assertEqual(self._refreshed(self.past()).call_count, 0)
        self.assertEqual(self._refreshed(self.past(self.history.results({ONE: Row(20)}))).call_count, 1)

    def test_a_host_that_does_not_answer_takes_nothing_away(self) -> None:
        self.history.check({ONE: Row(10)})
        past = self.past()
        past.read_kept()
        before = past.revision
        past.follow([self.history.results({ONE: Row(20)})])
        self._refreshed(past, side_effect=GitError("no answer"))
        self.assertEqual(past.report()["state"], RepoState.READY)
        self.assertGreater(past.revision, before)

    def test_without_a_copy_and_a_host_it_says_so(self) -> None:
        self.history.check({ONE: Row(10)})
        past = Past(replace(Settings.read({}), activity_dir=self.folder), "acme/other")
        past.follow([self.history.data])
        self._refreshed(past, side_effect=GitError("no answer"))
        self.assertEqual(past.report(), {"state": RepoState.FAILED, "modules": {}})


if __name__ == "__main__":
    unittest.main()
