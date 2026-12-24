"""A run looked into while it goes on: what is asked, what is kept, and what is said when the host says nothing."""

from __future__ import annotations

import json
import unittest
from collections.abc import Sequence
from dataclasses import replace
from queue import Empty, Queue
from typing import Any
from unittest.mock import Mock

from app.contracts import Answer, Json
from app.enums import CacheStore, RunResult
from app.modules.host import gitlab
from app.modules.host.client import HostError, LimitReached, Reply
from app.modules.host.dialects import DIALECTS
from app.modules.host.github import GITHUB
from app.modules.host.jobs import read_log
from app.modules.host.runs import HostRuns
from app.settings import Settings
from app.support.rounds import Again, Rounds
from app.support.stores import Memory, Store

AT = "2026-03-02T09:00:00Z"
LOG = f"\ufeff{AT} ##[group]Run make test\n{AT[:17]}03.5000000Z \x1b[31mfailed\x1b[0m\n{AT[:17]}03.6Z ##[endgroup]\n{AT[:17]}04Z ##[error]exit code 1\n"


def run(result: str | None) -> Json:
    return {"id": 7, "name": "CI", "event": "push", "status": "completed" if result else "in_progress", "conclusion": result, "created_at": AT, "head_branch": "main"}


def job(result: str | None) -> Json:
    step = {"name": "Test", "status": "completed", "conclusion": "failure", "started_at": AT, "completed_at": f"{AT[:17]}09Z"}
    return {"id": 9, "name": "test", "status": "completed" if result else "in_progress", "conclusion": result, "started_at": AT, "completed_at": None, "labels": ["ubuntu"], "steps": [step]}


class Told:
    left = 50

    def __init__(self, result: str | None, error: Exception | None = None) -> None:
        self.result = result
        self.error = error
        self.asked: list[str] = []

    def seconds_left(self) -> float:
        return 100.0

    def get(self, path: str, etag: str = "") -> Reply:
        self.asked.append(path)
        if self.error:
            raise self.error
        notes = [{"annotation_level": "failure", "message": "exit code 1", "path": "api/x.py", "start_line": 4}]
        answers: Sequence[tuple[str, Any]] = (("/jobs", {"jobs": [job(self.result)]}), ("/annotations", notes), ("/runs/7", run(self.result)), ("/runs", {"workflow_runs": [run(self.result)]}))
        return Reply(next(data for end, data in answers if end in path), "")

    def text(self, path: str) -> str:
        self.asked.append(path)
        return LOG


class RunsTest(unittest.TestCase):
    def setUp(self) -> None:
        self.settings = Settings.read({})
        self.store = Store(CacheStore.MEMORY, Memory)

    def runs(self, api: Told, **changed: Any) -> HostRuns:
        repos = {"learner-1": "acme/shop", "learner-2": "acme/shop"}
        return HostRuns(replace(self.settings, **changed), GITHUB, api, self.store, repos.get, lambda learner, runs: runs if learner == "learner-1" else [])

    def read(self, answer: Answer | None) -> Json:
        assert answer
        data: Json = json.loads(answer.body)
        return data

    def test_a_finished_run_is_asked_about_once_even_after_a_restart(self) -> None:
        api = Told("failure")
        found = self.read(self.runs(api).one("learner-1", 7))
        self.assertEqual((found["says"], found["run"]["result"], found["jobs"][0]["steps"]), ("ready", "failed", [["Test", "failed", 9]]))
        self.assertEqual(found["notes"]["9"], [{"mark": "error", "text": "exit code 1", "path": "api/x.py", "line": 4}])
        again = Told("failure")
        self.assertEqual(self.read(self.runs(again).one("learner-1", 7)), found)
        self.assertEqual((len(api.asked), again.asked), (3, []))

    def test_a_run_that_is_started_again_is_asked_about_again(self) -> None:
        api = Told("failure")
        runs = self.runs(api, code_host_token="x", code_host_live=0)

        def seen() -> tuple[str, str]:
            found = self.read(runs.one("learner-1", 7))
            return found["says"], found["run"]["result"]

        self.assertEqual(seen(), ("ready", "failed"))
        api.result = None
        self.assertEqual(seen(), ("ready", "failed"), "nobody asked for the newest runs yet")
        runs.newest("learner-1")
        api.error = HostError("404")
        self.assertEqual(seen(), ("missing", "failed"), "what was kept is shown while the host says nothing")
        api.error = None
        self.assertEqual(seen(), ("ready", "running"))
        api.result = "success"
        self.assertEqual(seen(), ("ready", "passed"), "the list is older than what was seen of the run")
        asked = len(api.asked)
        self.assertEqual((seen(), len(api.asked)), (("ready", "passed"), asked))

    def test_a_run_that_goes_on_is_shared_by_everyone_who_watches(self) -> None:
        api = Told(None)
        runs = self.runs(api)
        for _ in range(3):
            self.assertEqual(self.read(runs.one("learner-1", 7))["run"]["result"], RunResult.RUNNING)
        self.assertEqual(len(api.asked), 2, "the run and its jobs, once")
        self.assertEqual(self.read(runs.newest("learner-1"))["runs"][0]["branch"], "main")

    def test_two_projects_in_one_repo_share_the_question_and_not_the_runs(self) -> None:
        api = Told("success")
        runs = self.runs(api)
        self.assertEqual([len(self.read(runs.newest(learner))["runs"]) for learner in ("learner-1", "learner-2")], [1, 0])
        self.assertEqual(len(api.asked), 1)

    def test_says_why_there_is_nothing(self) -> None:
        for error, says in ((LimitReached("x"), "limit"), (HostError("404"), "missing"), (HostError("timeout"), "silent")):
            with self.subTest(says):
                self.assertEqual(self.read(self.runs(Told(None, error)).one("learner-1", 7))["says"], says)
        self.assertIsNone(self.runs(Told(None)).one("nobody", 7))

    def test_whoever_waits_behind_a_silent_host_is_told_at_once(self) -> None:
        api = Told(None, HostError("timeout"))
        runs = self.runs(api)
        self.assertEqual([self.read(runs.one("learner-1", run))["says"] for run in (7, 8, 9)], ["silent"] * 3)
        self.assertEqual(len(api.asked), 1)

    def test_a_log_needs_a_token_where_the_host_asks_for_one(self) -> None:
        api = Told(None)
        self.assertEqual((self.read(self.runs(api).log("learner-1", 9))["says"], api.asked), ("sign_in", []))
        found = self.read(self.runs(api, code_host_token="x").log("learner-1", 9))
        self.assertEqual(found["lines"], [[0, "group", "Run make test"], [3, "plain", "failed"], [4, "error", "exit code 1"]])

    def test_every_host_has_its_own_way_to_a_run(self) -> None:
        for name, dialect in DIALECTS.items():
            with self.subTest(name):
                self.assertTrue(dialect.paths.run.format(repo="a/b", id="a%2Fb", run=7).endswith("/7"))
        jobs = gitlab.jobs([{"id": 2, "stage": "test", "name": "unit", "status": "failed"}, {"id": 1, "stage": "build", "name": "api", "status": "running"}])
        self.assertEqual([(one.name, one.result) for one in jobs], [("build · api", RunResult.RUNNING), ("test · unit", RunResult.FAILED)])

    def test_a_log_without_times_still_reads(self) -> None:
        self.assertEqual(read_log("$ make\nERROR: no")["lines"], [[None, "command", "make"], [None, "error", "no"]])

    def test_asking_again_waits_its_turn(self) -> None:
        work = Mock(busy=False)
        again = Again(60, [work])
        self.assertEqual((again.now(), again.now(), work.again.call_count), (True, False, 1))

    def rounds(self, *, by_clock: bool) -> tuple[Rounds, Queue[bool]]:
        done = Queue[bool]()
        rounds = Rounds("test", 30, done.put, by_clock=by_clock)
        rounds.wake()
        rounds.start()
        return rounds, done

    def test_with_sync_off_a_full_round_waits_until_someone_asks(self) -> None:
        rounds, done = self.rounds(by_clock=False)
        self.assertFalse(done.get(timeout=5), "the start only fills in what was never read")
        rounds.wake_if_due()
        self.assertTrue(done.get(timeout=5))
        rounds.wake_if_due()
        with self.assertRaises(Empty):
            done.get(timeout=0.1)
        rounds.wake()
        self.assertTrue(done.get(timeout=5), "the button does not wait for the clock")

    def test_with_sync_on_the_first_round_is_a_full_one(self) -> None:
        self.assertTrue(self.rounds(by_clock=True)[1].get(timeout=5))

    def test_sync_is_off_until_it_is_switched_on(self) -> None:
        self.assertEqual([Settings.read({"AUTO_SYNC": said} if said else {}).auto_sync for said in ("", "off", "on")], [False, False, True])


if __name__ == "__main__":
    unittest.main()
