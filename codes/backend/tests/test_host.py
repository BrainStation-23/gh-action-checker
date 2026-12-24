"""The code host's answers: what is kept of them, when they are asked for, and what is done when none comes."""

from __future__ import annotations

import json
import time
import unittest
from collections.abc import Sequence
from dataclasses import replace
from email.message import Message
from http.client import BadStatusLine
from typing import Any, Self
from unittest import mock
from urllib.error import HTTPError, URLError

from app.api import NARROW
from app.contracts import Json, RepoRef, Share
from app.enums import CacheStore, Lang, RunResult
from app.modules.host import gitlab
from app.modules.host.client import HostApi, HostError, LimitReached, Reply
from app.modules.host.dialects import DIALECTS
from app.modules.host.facts import Run, run_told, runs_of
from app.modules.host.github import GITHUB, runs, talk
from app.modules.host.service import KEPT, HostNews
from app.settings import Settings
from app.support.answers import Texts, words
from app.support.codehost import CodeHost
from app.support.endpoints import SHOWN, settings_list
from app.support.stores import Memory, Store
from app.web import policy

DAY = "2026-03-02"


def run(conclusion: str | None, minutes: int = 2, name: str = "CI", event: str = "push") -> Json:
    return {
        "id": 7,
        "name": name,
        "event": event,
        "status": "completed" if conclusion else "in_progress",
        "conclusion": conclusion,
        "created_at": f"{DAY}T09:00:00Z",
        "run_started_at": f"{DAY}T09:00:00Z",
        "updated_at": f"{DAY}T09:{minutes:02}:00Z",
        "display_title": "a private title",
    }


RUNS: Json = {"total_count": 40, "workflow_runs": [run("success", 1), run("failure", 3), run("cancelled", 30), run(None), run("success", 5, "Deploy")]}
TALK: list[Json] = [
    {"state": "closed", "created_at": f"{DAY}T09:00:00Z", "comments": 2, "pull_request": {"merged_at": f"{DAY}T10:30:00Z"}},
    {"state": "open", "created_at": f"{DAY}T09:00:00Z", "pull_request": {"merged_at": None}},
    {"state": "closed", "created_at": f"{DAY}T09:00:00Z", "pull_request": {"merged_at": None}},
    {"state": "closed", "created_at": f"{DAY}T09:00:00Z", "closed_at": f"{DAY}T09:10:00Z", "labels": [{"name": "bug"}]},
]


class Told:
    """Stands in for the host: the same answers, and a tag that says nothing changed."""

    left = 50

    def seconds_left(self) -> float:
        return 60.0

    def __init__(self, error: Exception | None = None) -> None:
        self.asked: list[tuple[str, str]] = []
        self.error = error

    def get(self, path: str, etag: str = "") -> Reply:
        self.asked.append((path, etag))
        if self.error:
            raise self.error
        if etag:
            return Reply(None, etag)
        return Reply(RUNS if "/runs" in path else TALK if "/issues" in path else {"stargazers_count": 3}, "one")


class FactsTest(unittest.TestCase):
    def test_counts_runs_by_how_they_came_out(self) -> None:
        found = runs(RUNS)
        self.assertEqual(found["results"], [["passed", 2], ["failed", 1], ["stopped", 1], ["running", 1]])
        self.assertEqual((found["total"], found["read"], found["days"]), (40, 5, [[DAY, 2, 1, 1, 1]]))
        self.assertEqual(found["seconds"], 180, "the middle of the finished runs; a cancelled one says nothing")

    def test_a_run_late_in_the_day_counts_where_the_server_is(self) -> None:
        late = {**run("success"), "run_started_at": f"{DAY}T20:00:00Z", "created_at": f"{DAY}T20:00:00Z", "updated_at": f"{DAY}T20:01:00Z"}
        with mock.patch.dict("os.environ", {"TZ": "Asia/Dhaka"}):
            time.tzset()
            self.addCleanup(time.tzset)
            found = runs({"total_count": 1, "workflow_runs": [late]})
        self.assertEqual(found["days"], [["2026-03-03", 1, 0, 0, 0]])

    def test_keeps_no_title(self) -> None:
        self.assertNotIn("private", json.dumps(runs(RUNS)))

    def test_tells_pull_requests_from_issues(self) -> None:
        found = talk(TALK)
        self.assertEqual({key: found["pulls"][key] for key in ("open", "merged", "closed", "minutes")}, {"open": 1, "merged": 1, "closed": 1, "minutes": 90})
        self.assertEqual({key: found["issues"][key] for key in ("open", "closed", "minutes")}, {"open": 0, "closed": 1, "minutes": 10})


PIPELINES: list[Json] = [
    {"id": 3, "status": "success", "source": "merge_request_event", "created_at": f"{DAY}T09:00:00.000Z", "updated_at": f"{DAY}T09:04:00.000Z", "name": None},
    {"id": 2, "status": "failed", "source": "push", "created_at": f"{DAY}T08:00:00.000Z", "updated_at": f"{DAY}T08:02:00.000Z", "name": "Nightly"},
    {"id": 1, "status": "pending", "source": "push", "created_at": f"{DAY}T07:00:00.000Z", "updated_at": f"{DAY}T07:00:00.000Z"},
]


class GitlabTest(unittest.TestCase):
    def test_a_pipeline_reads_like_any_other_run(self) -> None:
        found = gitlab.runs(PIPELINES)
        self.assertEqual(found["results"], [["passed", 1], ["failed", 1], ["stopped", 0], ["running", 1]])
        self.assertEqual((found["seconds"], found["events"]), (180, [("push", 2), ("pull_request", 1)]))

    def test_every_host_tells_the_same_things(self) -> None:
        self.assertEqual(set(gitlab.runs(PIPELINES)), set(runs(RUNS)))
        merged = [{"state": "merged", "created_at": f"{DAY}T09:00:00Z", "merged_at": f"{DAY}T10:30:00Z", "user_notes_count": 2}]
        self.assertEqual(set(gitlab.pulls(merged)), set(talk(TALK)["pulls"]))
        self.assertEqual(set(gitlab.issues([{"state": "opened"}])), set(talk(TALK)["issues"]))
        self.assertEqual(set(gitlab.about({})), set(GITHUB.parts["about"].keep({})))


class HostTest(unittest.TestCase):
    def test_the_host_is_named_by_the_environment(self) -> None:
        self.assertEqual(Settings.read({}).code_host.key, "github")
        self.assertEqual(Settings.read({"CODE_HOST": "GitLab"}).code_host.key, "gitlab")
        self.assertEqual(Settings.read({"CODE_HOST": "nowhere"}).code_host.key, "github")

    def test_every_host_can_be_read(self) -> None:
        for key in ("github", "gitlab"):
            self.assertIn(CodeHost.read(key).speaks, DIALECTS)

    def test_a_page_may_ask_the_chosen_host_only(self) -> None:
        self.assertIn("connect-src 'self' https://gitlab.com", policy(CodeHost.read("gitlab")))
        self.assertNotIn("github", policy(CodeHost.read("gitlab")))

    def test_the_words_carry_the_names_of_the_settings(self) -> None:
        for lang in Lang:
            said = " ".join(Texts(Settings.read({"CODE_HOST": "gitlab", "APP_NAME": "Acme Checks"}))(lang).values())
            self.assertIn(CodeHost.read("gitlab").named(lang)[1], said)
            self.assertIn("Acme Checks", said)
            self.assertNotIn(CodeHost.read("github").named(lang)[0], said)

    def test_a_bangla_ending_joins_a_bangla_name(self) -> None:
        said = " ".join(Texts(Settings.read({"CODE_HOST": "gitlab"}))(Lang.BN).values())
        self.assertNotRegex(said, r"[\u0980-\u09e5]-(এর|এ|কে)\b")


class ServiceTest(unittest.TestCase):
    def setUp(self) -> None:
        self.settings = Settings.read({})
        self.store = Store(CacheStore.MEMORY, Memory)

    def service(self, api: Told, *repos: str) -> HostNews:
        service = HostNews(self.settings, GITHUB, api, self.store)
        service.follow([RepoRef(f"learner-{at}", repo, "") for at, repo in enumerate(repos, 1)])
        service.refresh()
        return service

    def test_a_restart_asks_nothing_it_already_knows(self) -> None:
        self.service(Told(), "acme/shop")
        again = Told()
        service = self.service(again, "acme/shop")
        self.assertEqual(again.asked, [])
        self.assertEqual(service.report()["learners"]["learner-1"]["about"]["stars"], 3)

    def test_a_repo_that_left_the_list_is_let_go(self) -> None:
        service = self.service(Told(), "acme/shop", "acme/till")
        service.follow([RepoRef("learner-1", "acme/shop", "")])
        self.assertEqual(set(service._found), {"acme/shop"})

    def test_an_old_answer_is_asked_for_by_its_tag_and_kept_when_unchanged(self) -> None:
        self.service(Told(), "acme/shop")
        self.settings = replace(self.settings, code_host_minutes=0, auto_sync=True)
        again = Told()
        service = self.service(again, "acme/shop")
        self.assertEqual({etag for _, etag in again.asked}, {"one"})
        self.assertEqual(service.report()["learners"]["learner-1"]["runs"]["total"], 40)

    def test_what_was_kept_in_an_older_shape_is_shown_and_asked_for_anew(self) -> None:
        self.service(Told(), "acme/shop")
        self.store.put("github", "acme__shop", {**self.store.get("github", "acme__shop"), "kept": KEPT - 1})
        again = Told()
        self.service(again, "acme/shop")
        self.assertEqual({etag for _, etag in again.asked}, {""}, "a tag would bring the old counts back")
        self.store.put("github", "acme__shop", {**self.store.get("github", "acme__shop"), "kept": KEPT - 1})
        service = self.service(Told(LimitReached("x")), "acme/shop")
        self.assertEqual(service.report()["learners"]["learner-1"]["runs"]["total"], 40)

    def test_the_limit_ends_the_round(self) -> None:
        api = Told(LimitReached("x"))
        service = self.service(api, "acme/shop", "acme/blog")
        self.assertEqual(len(api.asked), 1)
        self.assertEqual(service.refresh(), 65.0, "goes on once the limit starts again")
        self.assertEqual({one["state"] for one in service.report()["learners"].values()}, {"waiting"})

    def test_a_missing_repo_leaves_the_others_alone(self) -> None:
        api = Told(HostError("404"))
        service = self.service(api, "acme/shop", "acme/blog")
        self.assertEqual((len(api.asked), service.online), (2, True))

    def test_what_was_kept_and_is_not_understood_is_asked_for_again(self) -> None:
        self.service(Told(), "acme/shop")
        self.store.put("github", "acme__shop", {**self.store.get("github", "acme__shop"), "parts": {"about": 7}})
        again = Told()
        with self.assertLogs("host", "WARNING"):
            service = self.service(again, "acme/shop")
        self.assertTrue(again.asked)
        self.assertEqual(service.report()["learners"]["learner-1"]["state"], "ready")

    def test_whatever_shape_is_kept_the_others_go_on(self) -> None:
        for wrong in ({"asked": "now"}, {"asked": 1e30}, {"parts": []}, {"parts": {"about": {"data": 1}, "runs": {"data": 2}, "talk": {"data": 3}}}):
            with self.subTest(str(wrong)):
                self.service(Told(), "acme/shop")
                self.store.put("github", "acme__shop", {**self.store.get("github", "acme__shop"), **wrong})
                service = self.service(Told(), "acme/shop", "acme/blog")
                self.assertEqual([one["state"] for one in service.report()["learners"].values()], ["ready", "ready"])

    def test_a_wrong_repo_name_costs_only_itself(self) -> None:
        service = self.service(Told(), "no repo", "acme/shop")
        self.assertEqual([one["state"] for one in service.report()["learners"].values()], ["failed", "ready"])
        self.assertIsNone(service.repo_of("learner-1"))

    def test_a_repo_of_two_modules_gives_each_its_own_runs(self) -> None:
        self.service(Told(), "acme/shop")
        kept = self.store.get("github", "acme__shop")
        told = [run_told(Run(at, "Tests", "push", RunResult.PASSED, 60, f"2026-12-0{at}T10:00:00Z", branch)) for at, branch in enumerate(("main", "crm", "crm", "try"), 1)]
        kept["parts"]["runs"]["data"] = {**kept["parts"]["runs"]["data"], "every_run": told}
        self.store.put("github", "acme__shop", kept)
        service = HostNews(self.settings, GITHUB, Told(), self.store)
        service.follow([RepoRef("hr--one", "acme/shop", "", share=Share("main", "", (), ("crm",))), RepoRef("crm--one", "acme/shop", "", share=Share("crm", "", ("main",)))])
        service.refresh()
        self.assertEqual({learner: [run["branch"] for run in runs] for learner, runs in service.runs().items() if learner}, {"hr--one": ["main", "try"], "crm--one": ["crm", "crm"]})
        self.assertEqual({learner: one["runs"]["read"] for learner, one in service.report()["learners"].items()}, {"hr--one": 2, "crm--one": 2})
        self.assertEqual({learner: [run["branch"] for run in service.own_runs(learner, told)] for learner in ("hr--one", "crm--one")}, {"hr--one": ["main", "try"], "crm--one": ["crm", "crm"]})

    def test_older_runs_of_a_shared_repo_are_the_first_projects(self) -> None:
        held = [run_told(Run(at, "CI", "push", RunResult.PASSED, 60, f"{DAY}T09:00:00Z", branch)) for at, branch in enumerate(("crm", "crm", "main"))]
        told: Json = {"total": 140, "every_run": held}
        totals = [runs_of(told, share, "main")["total"] for share in (Share("main", "", (), ("crm",)), Share("crm", "", ("main",)))]
        self.assertEqual(totals, [138, 2])

    def test_the_page_has_every_run_that_was_read(self) -> None:
        service = self.service(Told(), "acme/shop")
        runs = service.report()["learners"]["learner-1"]["runs"]
        self.assertNotIn("every_run", runs)
        self.assertEqual((runs["read"], runs["last"]), (5, service.runs()["learner-1"]))


class Headers(dict[str, str]):
    pass


class Page:
    headers = Headers({"X-RateLimit-Remaining": "12", "X-RateLimit-Reset": "99999999999", "ETag": "one"})

    length = 0

    def __init__(self, *pieces: bytes) -> None:
        self.pieces = list(pieces or (b"{}",))

    def read1(self, _: int) -> bytes:
        return self.pieces.pop(0) if self.pieces else b""

    def __enter__(self) -> Self:
        return self

    def __exit__(self, *_: object) -> None:
        return None


class ClientTest(unittest.TestCase):
    def api(self, answers: Sequence[Page | Exception], keep: int = 0) -> tuple[HostApi, list[float], list[Any]]:
        slept: list[float] = []
        sent: list[Any] = []
        settings = replace(Settings.read({}), code_host_seconds=5, code_host_retries=2, code_host_wait=3, code_host_keep=keep)
        api = HostApi(settings, GITHUB, slept.append)
        left = iter(answers)

        def answer(request: Any, timeout: int) -> Page:
            sent.append((request.full_url, timeout))
            found = next(left)
            if isinstance(found, Exception):
                raise found
            return found

        api._open = answer
        return api, slept, sent

    def test_waits_longer_before_each_new_try(self) -> None:
        api, slept, sent = self.api([URLError("down"), URLError("down"), Page()])
        self.assertEqual(api.get("/repos/acme/shop").data, {})
        self.assertEqual((slept, len(sent)), ([3, 6], 3))

    def test_gives_up_after_the_last_try(self) -> None:
        api, _, _ = self.api([URLError("down")] * 3)
        self.assertRaises(HostError, api.get, "/repos/acme/shop")

    def test_no_try_starts_that_the_page_would_not_wait_for(self) -> None:
        clock = iter([0, 23])
        with mock.patch("app.modules.host.client.time.monotonic", lambda: next(clock)):
            api, slept, sent = self.api([URLError("slow"), Page()])
            self.assertRaises(HostError, api.get, "/repos/acme/shop")
        self.assertEqual((slept, len(sent)), ([], 1))

    def test_leaves_the_last_questions_to_the_browser(self) -> None:
        api, _, sent = self.api([Page()], keep=12)
        api.get("/repos/acme/shop")
        self.assertRaises(LimitReached, api.get, "/repos/acme/blog")
        self.assertEqual(len(sent), 1)


    def refused(self, code: int, **headers: str) -> HTTPError:
        told = Message()
        for name, value in headers.items():
            told[name.replace("_", "-")] = value
        return HTTPError("https://api.github.com", code, "no", told, None)

    def test_a_host_that_asks_for_quiet_is_left_alone(self) -> None:
        for error, seconds in ((self.refused(429), 60), (self.refused(429, Retry_After="7"), 7), (self.refused(403, Retry_After="30"), 30)):
            with self.subTest(code=error.code, seconds=seconds):
                api, slept, sent = self.api([error])
                self.assertRaises(LimitReached, api.get, "/repos/acme/shop")
                self.assertRaises(LimitReached, api.get, "/repos/acme/blog")
                self.assertEqual((len(sent), slept), (1, []))
                self.assertAlmostEqual(api.seconds_left(), seconds, delta=2)

    def test_one_repo_that_is_forbidden_is_no_limit(self) -> None:
        for error in (self.refused(403), self.refused(404)):
            api, _, _ = self.api([error, Page()])
            with self.assertRaisesRegex(HostError, str(error.code)) as told:
                api.get("/repos/acme/shop")
            self.assertNotIsInstance(told.exception, LimitReached)
            self.assertEqual(api.get("/repos/acme/blog").data, {})

    def test_an_answer_cut_short_is_asked_for_again_and_nonsense_is_not(self) -> None:
        half = Page(b"{")
        half.length = 9
        with self.assertLogs("host", "WARNING") as told:
            api, _, sent = self.api([half, BadStatusLine("x"), Page()])
            self.assertEqual((api.get("/repos/acme/shop").data, len(sent)), ({}, 3))
        self.assertNotIn("acme", str([vars(record) for record in told.records]))
        for nonsense in (b"<html>", b"", b"\xff", b"[" * 200_000):
            api, _, sent = self.api([Page(nonsense)])
            self.assertRaises(HostError, api.get, "/repos/acme/shop")
            self.assertEqual(len(sent), 1)

    def test_an_answer_that_drips_ends_at_the_time_limit(self) -> None:
        clock = iter(range(0, 1000, 3))
        with mock.patch("app.modules.host.client.time.monotonic", lambda: next(clock)), self.assertLogs("host", "WARNING"):
            api, _, _ = self.api([Page(*[b" "] * 50) for _ in range(3)])
            self.assertRaises(HostError, api.get, "/repos/acme/shop")


class DescriptionTest(unittest.TestCase):
    def test_every_setting_and_filter_has_its_words(self) -> None:
        for lang in Lang:
            said = words(lang)
            self.assertEqual([name for name in NARROW if f"api.in.{name}" not in said], [])
            self.assertEqual([name for name, _ in SHOWN if f"env.{name}" not in said], [])

    def test_a_token_is_never_shown(self) -> None:
        listed = settings_list(Settings.read({"CODE_HOST_TOKEN": "not-a-real-token"}), words(Lang.EN))
        self.assertNotIn("not-a-real-token", json.dumps(listed))
