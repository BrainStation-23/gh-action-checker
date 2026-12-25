"""A whole site of invented data: one module, two learners, one small repo and a code host that answers from here.

The examples of the API page are what the real app says about it (api_examples.py), so no learner is ever in them.
"""

from __future__ import annotations

import base64
import json
import logging
import tempfile
import time
from collections.abc import Iterator, Mapping, Sequence
from contextlib import ExitStack, contextmanager
from dataclasses import dataclass, field, replace
from datetime import UTC, datetime, tzinfo
from pathlib import Path
from typing import Any, Final
from unittest import mock

import scoring
import site_data
from app.api import Sources
from app.api_trainer import TrainerSources
from app.contracts import Json, NoAnswer, Refresh, RepoRef
from app.enums import FaultKind, Instead, SitePart
from app.modules.activity.git import GitCopy
from app.modules.activity.past import Past
from app.modules.activity.reader import RepoReader
from app.modules.activity.service import Activity
from app.modules.host.client import HostError, LimitReached, Reply
from app.modules.host.github import GITHUB
from app.modules.host.runs import HostRuns
from app.modules.host.service import HostNews
from app.modules.reports.documents.service import Documents
from app.modules.reports.service import Reports
from app.modules.search.service import Index
from app.modules.site.source import Source
from app.modules.trainer.alerts import Alerts
from app.modules.trainer.notes import Notes
from app.modules.trainer.ways import Chat
from app.settings import ROOT, Settings
from app.support.answers import Texts, look
from app.support.health import Found, Probe
from app.support.reading import Fault
from app.support.stores import open_store
from app.web import create_app
from fastapi import FastAPI
from submissions import CHECKS, Entry, Module
from test_activity import Repo

DAY: Final = "2026-03-02"
LOCK: Final = "2026-03-03T23:59:59+06:00"
"""The last commit of the one repo comes a day after it."""
OWN: Final = "acme/checker"
README: Final = "# One\n\nLeave requests for a small team. The API is in `api/main.py`.\n\n```bash\nmake up\n```\n"
LOGO: Final = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><circle cx="4" cy="4" r="4"/></svg>\n'
SIGNED: Final = "feat: leave form\n\nCo-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
LOG: Final = f"{DAY}T09:00:00Z ##[group]Run make test\n{DAY}T09:00:03Z 12 passed\n{DAY}T09:00:04Z ##[error]exit code 1\n"
DOT: Final = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")


KEY: Final = "a-key-of-many-letters"
NOTE: Final = "5d0c7e1f9a3b2c48"
RULES: Final = "".join(
    f"def {name}(days: int) -> int:\n    left = {left} - days\n    if left < 0:\n        raise ValueError('{name} is used up')\n    return left\n\n\n"
    for name, left in (("casual", 10), ("sick", 14), ("earned", 20), ("festival", 11), ("unpaid", 30), ("study", 5), ("parental", 90), ("moving", 1), ("remote", 24), ("blood", 2))
)
"""Fifty lines of code that two invented repos share."""


def _run(number: int, name: str, result: str | None) -> Json:
    return {
        "id": number,
        "name": name,
        "run_number": number - 100,
        "event": "push",
        "status": "completed" if result else "in_progress",
        "conclusion": result,
        "created_at": f"{DAY}T09:00:00Z",
        "run_started_at": f"{DAY}T09:00:00Z",
        "updated_at": f"{DAY}T09:02:00Z",
        "head_branch": "main",
        "head_sha": "3f9c1ab27d5e4c0f8a61b2d3e4f5061728394a5b",
        "display_title": "leave form",
    }


def _job(result: str | None) -> Json:
    done = {"status": "completed", "started_at": f"{DAY}T09:00:05Z", "completed_at": f"{DAY}T09:01:10Z"}
    steps = [{"name": "Check out", "conclusion": "success", **done}, {"name": "Test", "conclusion": result, **done}]
    return {"id": 501, "name": "test", "conclusion": result, "labels": ["ubuntu-latest"], "steps": steps, **done}


RUNS: Final = [_run(102, "CI", "failure"), _run(101, "CI", "success")]
TALK: Final[list[Json]] = [
    {"state": "closed", "created_at": f"{DAY}T09:00:00Z", "comments": 2, "pull_request": {"merged_at": f"{DAY}T10:30:00Z"}},
    {"state": "open", "created_at": f"{DAY}T09:00:00Z", "labels": [{"name": "bug"}]},
]
NOTES: Final = [{"annotation_level": "failure", "message": "exit code 1", "path": "api/main.py", "start_line": 4}]
HOST: Final[Sequence[tuple[str, Any]]] = (
    ("/annotations", NOTES),
    ("/jobs", {"jobs": [_job("failure")]}),
    ("/runs/", RUNS[0]),
    ("/runs", {"total_count": 2, "workflow_runs": RUNS}),
    ("/issues", TALK),
)


class Host:
    """Stands in for the code host. `error` is what it says instead of an answer."""

    left = 50

    def __init__(self) -> None:
        self.error: Exception | None = None

    def seconds_left(self) -> float:
        return 1500.0

    def get(self, path: str, etag: str = "") -> Reply:
        if self.error:
            raise self.error
        return Reply(next((data for part, data in HOST if part in path), {"stargazers_count": 3}), "one")

    def text(self, path: str) -> str:
        if self.error:
            raise self.error
        return LOG


class Then(datetime):
    """The moment of every example, whenever and wherever they are made."""

    @classmethod
    def now(cls, tz: tzinfo | None = None) -> Then:
        return cls(2026, 3, 2, 9, tzinfo=UTC)

    @classmethod
    def fromtimestamp(cls, timestamp: float, tz: tzinfo | None = None) -> Then:
        return cls.now()

    def astimezone(self, tz: tzinfo | None = None) -> Then:
        return self


@dataclass(slots=True)
class Clock:
    """The time as a service sees it, so what it keeps can grow old at once."""

    ahead: float = 0.0

    def time(self) -> float:
        return time.time() + self.ahead


class Ticks:
    """A clock for what is measured: every look takes as long as the one before."""

    def __init__(self) -> None:
        self._at = 0.0

    def perf_counter(self) -> float:
        self._at += 0.0012
        return self._at


class Syncs:
    """The Sync of scripts/serve.py without its commands: a test never pulls."""

    def __init__(self) -> None:
        self.running = False

    def state(self) -> Json:
        steps = [{"name": "Pull saved results", "ok": True, "seconds": 1.4, "tail": ["Already up to date."]}]
        return {"running": self.running, "last": {"ok": True, "at": f"{DAY}T09:00:00Z", "seconds": 6.2, "steps": steps}}

    def start(self) -> bool:
        if self.running:
            return False
        self.running = True
        return True


@dataclass(slots=True)
class Row:
    """What scripts/site_data.py makes one learner of the saved results from."""

    entry: Entry
    results: dict[str, dict[str, Any]]
    status: dict[str, str]
    detail: dict[str, str]
    commit: str
    quality_parts: dict[str, dict[str, Any]]
    marks: list[scoring.Mark] = field(init=False)
    summary: scoring.Summary = field(init=False)

    def __post_init__(self) -> None:
        checks = {name: {"status": self.status[name], "detail": self.detail[name], **self.results[name]} for name in CHECKS}
        self.marks = scoring.marks_of(checks, scoring.rules())
        self.summary = scoring.summarize(self.marks, scoring.rules())


def _row(module: Module, number: int, repo: str, commit: str, status: str) -> Row:
    parts = [{"stack": "python", "path": "api"}]
    entry = Entry(f"learner-{number}", module, f"Learner {number}", "project-1", "full", repo, "main", list(CHECKS), parts, Settings.read({}), {}, lock=module.lock)
    items = {name: {"items": [{"name": "README", "status": status}]} for name in CHECKS}
    said = "All 1 checks passed" if status == "pass" else "1 check to fix"
    return Row(entry, items, dict.fromkeys(CHECKS, status), dict.fromkeys(CHECKS, said), commit, {"complexity": {"status": status, "detail": said}})


class One(Repo):
    def __init__(self, folder: Path, name: str = "one") -> None:
        self.tree = folder / f"tree-{name}"
        self.git_dir = folder / f"acme__{name}.git"
        self.tree.mkdir()
        self.git("init", "--quiet", "--initial-branch=main")


def _repo(folder: Path) -> str:
    """The one repo, `acme/one`: two branches, a tag, a picture, and a commit an AI tool signed."""
    repo = One(folder)
    (repo.tree / "docs").mkdir()
    (repo.tree / "docs" / "logo.png").write_bytes(DOT)
    repo.commit("docs: plan first", {"README.md": README, "docs/logo.svg": LOGO, "docs/plan.md": "# Plan\n"}, f"{DAY}T09:00:00+06:00")
    repo.commit(SIGNED, {"api/main.py": "one = 1\ntwo = 2\n", "tests/test_main.py": "def test_one(): ...\n"}, "2026-03-03T09:00:00+06:00")
    repo.git("tag", "v1")
    repo.git("checkout", "-q", "-b", "idea")
    repo.commit("fix: two is three", {"api/main.py": "one = 1\ntwo = 3\n"}, "2026-03-04T09:00:00+06:00")
    repo.git("checkout", "-q", "main")
    return GitCopy(folder, "acme/one", 20).heads()["main"]


def alike_pair(folder: Path, settings: Settings) -> Activity:
    """Two repos of a module, `acme/left` and `acme/right`, that hold the same rules in files of other names."""
    refs = []
    for number, (name, path) in enumerate((("left", "api/leave.py"), ("right", "src/rules.py")), 1):
        repo = One(folder, name)
        repo.commit("feat: leave rules", {path: f"SITE = '{name}'\n\n\n{RULES}"}, f"2026-03-0{number}T09:00:00+06:00")
        commit = GitCopy(folder, f"acme/{name}", 20).heads()["main"]
        refs.append(RepoRef(f"learner-{number}", f"acme/{name}", commit, module="shop"))
    pair = Activity(settings, RepoReader.from_files())
    pair.follow(refs)
    pair.read_kept()
    return pair


def _earlier(data: Json, updated: str, changed: Mapping[int, Json]) -> str:
    """The results as an older check left them: the first item of some learners had another end."""
    found = json.loads(json.dumps(data))
    found["updated"] = updated
    for place, about in changed.items():
        row = found["learners"][place]
        mark = row["marks"][0]
        whole = about["status"] == "pass"
        earned = mark["marks"] if whole else 0
        row["earned"] += earned - mark["earned"]
        row["percent"] = round(row["earned"] / row["total"] * 100, 1)
        row["commit"] = about.get("commit", row["commit"])
        mark |= {"status": about["status"], "earned": earned, "share": float(whole), "detail": "All 1 checks passed" if whole else "1 check to fix"}
    return json.dumps(found)


def checker_repo(folder: Path, data: Json) -> None:
    """The checker's own repo with three checks: the first, one after a push, and one after the checker was changed."""
    repo = One(folder, OWN.rpartition("/")[2])
    results = "modules/shop/site.json"
    passed = {"status": "pass"}
    first = {0: {"status": "fail", "commit": "4c1d2e3f"}, 1: passed}
    repo.commit("chore: update scoreboard", {results: _earlier(data, "2026-02-26T09:00:00Z", first)}, "2026-02-26T15:00:00+06:00")
    repo.commit("chore: update scoreboard", {results: _earlier(data, "2026-02-27T09:00:00Z", {1: passed})}, "2026-02-27T15:00:00+06:00")
    repo.commit("fix: read a report line by line", {"scripts/lint_check.py": "LINES = True\n"}, "2026-02-28T10:00:00+06:00")
    repo.commit("chore: update scoreboard", {results: json.dumps(data)}, f"{DAY}T15:00:00+06:00")


RULE: Final[Json] = {"name": "Unused variable", "rule": "py/unused-local-variable", "level": "note", "status": "partial", "count": 2, "places": ["api/main.py:1", "api/main.py:2"]}
"""What CodeQL found in the first repo."""


@dataclass
class Asked:
    """The button that reads the repos again; `free` is false when it was pressed a moment ago."""

    free: bool
    reading: bool = False

    def now(self) -> bool:
        return self.free

    def if_due(self) -> None:
        """Nothing is due here."""


class LittleSite:
    """The app over that data. `app(state)` is the site when something about it is not as usual."""

    def __init__(self, box: Path) -> None:
        self.settings = replace(Settings.read({}), activity_dir=box, cache_dir=box, refresh_seconds=60)
        self._apps: dict[str, FastAPI] = {}
        notes = box / "trainer" / "notes.json"
        notes.parent.mkdir()
        kept = {"id": NOTE, "learner": "learner-1", "text": "Asked about the lock date. Will push again.", "at": f"{DAY}T09:00:00+00:00"}
        notes.write_text(json.dumps({"notes": [kept]}), encoding="utf-8")
        self.settings = replace(self.settings, trainer_dir=notes.parent)
        self.pair = alike_pair(box, self.settings)
        self.syncs = Syncs()
        self.clock = Clock()
        self.host = Host()
        self.faulty = False
        module = Module("shop", "Shop module", DAY, True, {"project-1": "Leave requests"}, {}, box / "shop", lock=LOCK)
        module.path.mkdir()
        rows = [_row(module, 1, "acme/one", _repo(box), "pass"), _row(module, 2, "acme/two", "9b1c0de", "fail")]
        rows[0].quality_parts["codeql-python"] = {"status": "partial", "detail": "", "items": [RULE]}
        site_data.write_module(module, rows, module.path, scoring.rules())
        checker_repo(box, json.loads((module.path / "site.json").read_text(encoding="utf-8")))
        self.modules = [module]
        self.entries = [row.entry for row in rows]

    def faults(self) -> list[Fault]:
        return [Fault(ROOT / "config" / "rules.yml", FaultKind.LINE, 12, Instead.LAST, None)] if self.faulty else []

    def _sources(self, settings: Settings, refresh: Refresh, *, read: bool, alone: bool) -> Sources:
        activity, store = Activity(settings, RepoReader.from_files()), open_store(settings)
        news = HostNews(settings, GITHUB, self.host, store, OWN)
        past = Past(settings, OWN)
        source = Source(settings, activity, None if alone else news, past=past)
        source.warm()
        if read:
            activity.read_kept()
            past.read_kept()
            news.refresh()
        texts = Texts(settings)
        runs = HostRuns(settings, GITHUB, self.host, store, news.repo_of, news.own_runs)
        return Sources(
            pages=source,
            reports=Reports(texts, source, activity, news),
            documents=Documents(texts, source),
            index=Index(store, source, texts, settings),
            repos=activity,
            runs=runs,
            past=past,
            refresh=refresh,
            trainer=TrainerSources(Notes(settings.trainer_dir, source.learners), Alerts(settings, texts, source, [Chat("https://chat.example/hook")]), self.pair),
        )

    def app(self, state: str) -> FastAPI:
        """`state` says what is not as usual, in words apart: busy, often, off, down, spare, signed, waiting, alone, faulty, broke, mute, key, served."""
        said = set(state.split())
        self.syncs.running = "busy" in said
        self.faulty = "faulty" in said
        self.clock.ahead = 0.0
        self.host.error = None
        if state not in self._apps:
            self._apps[state] = self._built(said)
        return self._apps[state]

    def _built(self, said: set[str]) -> FastAPI:
        settings = replace(self.settings, sync="off" not in said, code_host_token="a-token" if "signed" in said else "")
        settings = replace(settings, trainer_key=KEY if "key" in said else "", allowed_hosts=("checker.example.com",) if "served" in said else ())
        sources = self._sources(settings, Asked("often" not in said), read="waiting" not in said, alone="alone" in said)
        if "broke" in said:
            sources = replace(sources, pages=mock.Mock(answer=mock.Mock(side_effect=RuntimeError("a part of the server broke"))))
        if "mute" in said:
            silent = mock.Mock(side_effect=NoAnswer("git"))
            sources = replace(sources, repos=mock.Mock(look=silent, picture=silent))
            sources = replace(sources, trainer=replace(sources.trainer, alike=mock.Mock(beside=silent)) if sources.trainer else None)
        return create_app(settings, sources, [_probe(part, said) for part in SitePart])

    def turn(self, state: str) -> None:
        """What happened since the first question, when the state is about the code host."""
        said = set(state.split())
        self.clock.ahead = 3600.0 if "again" in said else 0.0
        self.host.error = next((error for name, error in LOST.items() if name in said), None)


LOST: Final[Mapping[str, Exception]] = {"limit": LimitReached("limit"), "gone": HostError("404"), "old": HostError("timeout")}
"""What the code host says in place of an answer."""


SAYS: Final[Mapping[SitePart, str]] = {
    SitePart.CODE_HOST: "github",
    SitePart.STORE: "file",
    SitePart.LOG: "stderr",
    SitePart.DISK: "52.3 GB",
    SitePart.GIT: "2.51.0",
}
DOWN: Final[Mapping[SitePart, tuple[str, str]]] = {SitePart.FILES: ("down", ""), SitePart.STORE: ("spare", "ConnectionError")}
"""The state of the site in which a part does not answer, and what it says then."""


def _probe(part: SitePart, said: set[str]) -> Probe:
    state, why = DOWN.get(part, ("", ""))
    found = Found(False, why) if state in said else Found(True, SAYS.get(part, ""))
    return Probe(part, part in (SitePart.PAGES, SitePart.FILES), lambda: found)


@contextmanager
def little_site() -> Iterator[LittleSite]:
    with tempfile.TemporaryDirectory() as folder, ExitStack() as patches:
        logging.disable(logging.CRITICAL)
        patches.callback(logging.disable, logging.NOTSET)
        patches.enter_context(mock.patch("state.branch_of", return_value="main"))
        patches.enter_context(mock.patch("site_data._now", return_value=f"{DAY}T09:00:00Z"))
        site = LittleSite(Path(folder))
        changed: Sequence[tuple[str, Any]] = (
            ("app.modules.site.saved.read_modules", lambda: site.modules),
            ("app.support.locks.read_modules", lambda: site.modules),
            ("app.support.locks.read_entries", lambda: site.entries),
            ("app.support.reading.READER.faults", site.faults),
            ("app.support.health.time", Ticks()),
            ("app.modules.site.source._files_version", lambda: "5b4da5b614df6d7a"),
            ("app.api_upkeep.SYNC", site.syncs),
            ("app.modules.host.runs.time", site.clock),
            ("app.modules.activity.service.datetime", Then),
            ("app.modules.trainer.notes.datetime", Then),
            ("app.modules.trainer.notes.secrets.token_hex", lambda _: "8c1f4a90e2b7d356"),
            ("app.modules.reports.service.datetime", Then),
            ("app.modules.host.service.datetime", Then),
            ("app.modules.site.source.look", lambda: {**look(), "repo": OWN}),
        )
        for name, stands_in in changed:
            patches.enter_context(mock.patch(name, stands_in))
        yield site
