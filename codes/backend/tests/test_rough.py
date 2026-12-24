"""The whole app under rough use: odd questions, git that fails, rules that break and are mended, and a site of 900 people."""

from __future__ import annotations

import json
import re
import statistics
import time
import unittest
from collections.abc import Iterator
from dataclasses import replace
from pathlib import Path
from typing import Final
from unittest import mock

from api_examples import Reply, send
from app.api import Sources
from app.enums import CacheStore, PageName
from app.modules.activity.git import GitError
from app.modules.activity.service import Activity
from app.modules.reports.documents.service import Documents
from app.modules.reports.service import Reports
from app.modules.search.service import Index
from app.modules.site.source import Source
from app.settings import Settings
from app.support.answers import Texts
from app.support.reading import parsed
from app.support.stores import Memory, Store
from app.web import create_app
from fastapi import FastAPI
from little_site import little_site
from test_broken import Site, learner

ODD: Final = ("", "nothing", "%00", "%C2%B2", "%FF", "..%2F..%2Fetc", "-1", "9" * 40, "%F0%9F%99%82", "a" * 300)
FEW_PEOPLE: Final = 5
MANY_PEOPLE: Final = 60
MODULES: Final = 15
ASKED: Final = ("/api/site", "/api/results", "/api/guide", "/api/search", "/api/reports/learners", "/api/reports/checks", "/api/digests/group", "/api/activity")
"""The invented results name a check that no way of marking knows, so that is tried here too."""


def questions(app: FastAPI) -> Iterator[str]:
    """Every address with odd words in its path, and in each thing it may be asked."""
    for path, methods in app.openapi()["paths"].items():
        if "get" not in methods or path.startswith("/api/sync"):
            continue
        usual = re.sub(r"\{name\}", "learners" if "report" in path else "group", path).replace("{learner}", "learner-1").replace("{part}", "tree").replace("{form}", "csv")
        usual = re.sub(r"\{\w+(:path)?\}", "1", usual)
        named = [param["name"] for param in methods["get"].get("parameters", []) if param["in"] == "query"]
        for odd in ODD:
            yield re.sub(r"\{[\w:]+\}", odd, path)
            yield from (f"{usual}?ref=main&path=README.md&names=learners&unseen=off&{name.replace('{column}', 'percent')}={odd}" for name in named)


class OddTest(unittest.TestCase):
    def test_no_question_breaks_the_app(self) -> None:
        with little_site() as site:
            app = site.app("")
            for path in dict.fromkeys(questions(app)):
                status = send(app, "get", path, {}).status
                self.assertIn(status, {200, 204, 403, 404, 422}, path[:120])

    def test_git_that_does_not_answer_is_told(self) -> None:
        with little_site() as site:
            app = site.app("")
            for path in ("/api/repos/learner-1/refs", "/api/repos/learner-1/raw?ref=main&path=docs/logo.svg"):
                with mock.patch("app.modules.activity.git.GitCopy._call", side_effect=GitError("TimeoutExpired")):
                    reply = send(app, "get", path, {})
                self.assertEqual((reply.status, json.loads(reply.body)), (503, {"detail": "no answer"}))
                self.assertEqual(send(app, "get", path, {}).status, 200, "nothing of it is kept")

    def test_a_learners_yaml_may_be_anything(self) -> None:
        for text in ("a: [", "[1]", "", "at: 2026-02-31", "[" * 5000, "\ud83d: 1", "a: &a [*a]", 'a: !!int ""', "a: !!bool maybe", "a: !!timestamp soon"):
            self.assertIsInstance(parsed(text), dict)


class BigSite(Site):
    def setUp(self) -> None:
        super().setUp()
        self.patch(mock.patch("app.modules.activity.reader.RESOURCES", self.resources))
        self.settings = replace(Settings.read({}), activity_dir=self.root / "copies")

    def app(self) -> tuple[FastAPI, Activity, Source]:
        activity = Activity(self.settings)
        source, texts = Source(self.settings, activity, None, look_seconds=0), Texts(self.settings)
        source.warm()
        index = Index(Store(CacheStore.MEMORY, Memory), source, texts, self.settings)
        return create_app(self.settings, Sources(source, Reports(texts, source, activity), Documents(texts, source), index, activity), []), activity, source


class RulesTest(BigSite):
    def test_the_git_history_comes_back_when_its_rules_do(self) -> None:
        for name in ("activity.yml", "ai-tools.yml", "ai-insight.yml"):
            with self.subTest(name):
                self.forget()
                path = f"codes/backend/resources/config/{name}"
                whole = (self.root / path).read_text(encoding="utf-8")
                self.write(path, "tools: 7\n")
                with self.assertLogs("activity", "WARNING") as told:
                    app, activity, source = self.app()
                    self.assertEqual([send(app, "get", at, {}).status for at in ("/api/activity", "/api/growth", "/api/results", "/api/reports/learners")], [404, 404, 200, 200])
                self.assertEqual(len(told.records), 1, "told once")
                self.assertFalse(self.read(source, PageName.SITE)["activity"])
                self.assertIn(path, self.faults(source))
                self.write(path, whole)
                self.assertTrue(self.read(source, PageName.SITE)["activity"])
                self.assertTrue(activity.ready)
                self.assertEqual((send(app, "get", "/api/activity", {}).status, self.faults(source)), (200, {}))

    def test_a_folder_nobody_may_write_in_costs_only_the_history(self) -> None:
        self.write("copies", "a file where a folder should be")
        app, activity, _ = self.app()
        with self.assertLogs("activity", "WARNING"):
            activity.refresh()
        told = json.loads(send(app, "get", "/api/activity", {}).body)
        self.assertEqual({one["state"] for one in told["learners"].values()}, {"failed"})

    def test_a_host_that_is_not_understood_is_not_asked(self) -> None:
        for wrong in ("github: 5\n", "github:\n  name: G\n", "a: [", (self.resources / "config" / "hosts.yml").read_text(encoding="utf-8").replace("https://api.github.com", "ftp://x")):
            with self.subTest(wrong[:20]):
                self.forget()
                self.write("codes/backend/resources/config/hosts.yml", wrong)
                settings = Settings.read({"CODE_HOST_TOKEN": "x"})
                self.assertEqual((settings.code_host.api, settings.code_host_read), ("", False))
                self.assertEqual(list(self.faults(self.source())), ["codes/backend/resources/config/hosts.yml"])


class ManyTest(BigSite):
    def fill(self, people: int) -> None:
        for module in range(1, MODULES + 1):
            key, names = f"module-{module}", [f"learner-{module}-{one}" for one in range(1, people + 1)]
            self.write(f"modules/{key}/module.yml", f"title: Module {module}\nweek: Week {module}\nprojects:\n  one: First\n")
            entries = "".join(f"  - {{ name: {name}, repo: acme/{name}, project: one, track: code, stack: python }}\n" for name in names)
            self.write(f"modules/{key}/submissions.yml", f"submissions:\n{entries}")
            self.write(f"modules/{key}/site.json", self.results(key, [learner(name) for name in names]))
            for name in names:
                self.write(f"modules/{key}/reports/{name}.md", f"# {name}\n")

    def took(self, app: FastAPI, path: str) -> tuple[float, Reply]:
        started = time.perf_counter()
        reply = send(app, "get", path, {})
        return (time.perf_counter() - started) * 1000, reply

    def times(self, people: int) -> dict[str, tuple[float, float]]:
        """For each address the first answer and the middle of the next ones, in milliseconds."""
        self.fill(people)
        self.forget()
        app, _, _ = self.app()
        paths = (*ASKED, "/api/docs/report/module-1/learner-1-1")
        found: dict[str, tuple[float, float]] = {}
        for path in paths:
            first, reply = self.took(app, path)
            self.assertEqual(reply.status, 200, path)
            read = Path.read_bytes
            with mock.patch.object(Path, "read_bytes", autospec=True, side_effect=read) as reads:
                found[path] = first, statistics.median(self.took(app, path)[0] for _ in range(5))
            self.assertLessEqual(reads.call_count, 5, f"{path} reads its files again")
        return found

    def test_no_address_grows_faster_than_the_number_of_people(self) -> None:
        few, many = self.times(FEW_PEOPLE), self.times(MANY_PEOPLE)
        print("\nms with", MODULES * FEW_PEOPLE, "and", MODULES * MANY_PEOPLE, "people: first, then again")
        for path, (first, again) in many.items():
            print(f"  {path:<40} {few[path][0]:7.1f} {few[path][1]:6.1f} | {first:7.1f} {again:6.1f}")
            grown = MANY_PEOPLE / FEW_PEOPLE * 2
            self.assertLess(first, few[path][0] * grown + 200, path)
            self.assertLess(again, few[path][1] * grown + 100, path)


if __name__ == "__main__":
    unittest.main()
