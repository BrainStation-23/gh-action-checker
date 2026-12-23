"""One run looked into while it goes on, or later. A finished run never changes, so it is asked about once and kept in the store;
one that is going on is asked again only after `code_host_live` seconds, however many people watch it."""

from __future__ import annotations

import json
import threading
import time
from collections.abc import Callable
from typing import Final
from urllib.parse import quote

from app.contracts import Answer, Json
from app.enums import HostSays, RunResult
from app.modules.host.client import Api, HostError, LimitReached
from app.modules.host.facts import HELD, Dialect
from app.modules.host.jobs import read_log
from app.settings import Settings
from app.support.answers import pack
from app.support.journal import Journal
from app.support.kept import Kept
from app.support.repos import folder_name
from app.support.stores import Store

log = Journal("runs")
type Key = tuple[str, str, int]
MOST_KEPT: Final = 300
AT_ONCE: Final = 8
"""Questions that may be on their way together. Two for the same thing wait for one answer."""
REST_SECONDS: Final = 10
"""A host that did not answer is left alone for so long: whoever waited behind the first is told at once."""
NEWEST: Final = 40
NOTED: Final = 6
"""Jobs of a run whose complaints are asked for: each is a question of the hourly limit."""


def _name(repo: str, run: int) -> str:
    return f"{folder_name(repo)}.{run}"


class HostRuns:
    def __init__(
        self,
        settings: Settings,
        dialect: Dialect,
        api: Api,
        store: Store,
        repo_of: Callable[[str], str | None],
        own_runs: Callable[[str, list[Json]], list[Json]],
    ) -> None:
        self._settings = settings
        self._dialect = dialect
        self._api = api
        self._store = store
        self._repo_of = repo_of
        self._own_runs = own_runs
        self._group = f"{settings.code_host.key}/runs"
        self._held: Kept[Key, tuple[float, Json]] = Kept(settings.run_cache_bytes, lambda one: len(json.dumps(one[1])))
        self._rests_until = 0.0
        self._locks = [threading.Lock() for _ in range(AT_ONCE)]

    def newest(self, learner: str) -> Answer | None:
        """The newest runs of a learner's project, as they are now. Projects in one repo share the question to the host."""
        repo = self._repo_of(learner)
        if repo is None:
            return None
        part = self._dialect.parts["runs"]
        told = self._asked(("newest", repo, 0), lambda: {"runs": part.keep(self._get(part.path, repo))[HELD]})
        if "runs" not in told:
            return pack(told)
        return pack({**told, "runs": self._own_runs(learner, told["runs"])[:NEWEST]})

    def one(self, learner: str, run: int) -> Answer | None:
        """A run with its jobs, their steps and what they complained about."""
        repo = self._repo_of(learner)
        if repo is None:
            return None
        kept = self._store.get(self._group, _name(repo, run))
        return pack(self._told(kept)) if "run" in kept else self._answer(("run", repo, run), lambda: self._run(repo, run))

    def log(self, learner: str, job: int) -> Answer | None:
        """What a job printed so far."""
        repo = self._repo_of(learner)
        if repo is None:
            return None
        if self._dialect.paths.log_signed and not self._settings.code_host_token:
            return pack(self._told({"lines": [], "cut": False}, HostSays.SIGN_IN))
        return self._answer(("log", repo, job), lambda: read_log(self._api.text(self._path(self._dialect.paths.log, repo, job=job))))

    @property
    def seconds(self) -> int:
        """Between two looks at something that goes on. Without a token the host allows few questions an hour."""
        return self._settings.code_host_live if self._settings.code_host_token else max(60, self._settings.code_host_live)

    def _told(self, data: Json, says: HostSays = HostSays.READY) -> Json:
        return {"says": says.value, "again": self.seconds, **data}

    def _answer(self, key: Key, ask: Callable[[], Json]) -> Answer:
        return pack(self._asked(key, ask))

    def _asked(self, key: Key, ask: Callable[[], Json]) -> Json:
        with self._locks[hash(key) % AT_ONCE]:
            asked_at, data = self._held.get(key) or (0.0, {})
            if data and time.time() - asked_at < self.seconds:
                return self._told(data)
            if time.time() < self._rests_until:
                return self._told(data, HostSays.SILENT)
            try:
                fresh = ask()
            except LimitReached:
                return {**self._told(data, HostSays.LIMIT), "again": round(self._api.seconds_left()) + 5}
            except HostError as error:
                log.warn("the host said nothing about a run", error, about=key[0])
                if str(error).isdecimal():
                    return self._told(data, HostSays.MISSING)
                self._rests_until = time.time() + REST_SECONDS
                return self._told(data, HostSays.SILENT)
            except Exception as error:
                log.fault("what the host said about a run was not understood", error, about=key[0])
                return self._told(data, HostSays.SILENT)
            self._held.put(key, (time.time(), fresh))
            return self._told(fresh)

    def _run(self, repo: str, run: int) -> Json:
        paths = self._dialect.paths
        about = paths.read_run(self._get(paths.run, repo, run=run))
        jobs = paths.read_jobs(self._get(paths.jobs, repo, run=run))
        failed = [job.id for job in jobs if job.result is RunResult.FAILED][:NOTED]
        notes = {str(job): [note.json() for note in paths.read_notes(self._get(paths.notes, repo, job=job))] for job in failed} if paths.read_notes else {}
        found = {"run": about, "jobs": [job.json() for job in jobs], "notes": notes}
        if about["result"] != RunResult.RUNNING:
            self._store.put(self._group, _name(repo, run), found, MOST_KEPT)
        return found

    def _get(self, path: str, repo: str, **numbers: int) -> Json:
        data: Json = self._api.get(self._path(path, repo, **numbers)).data
        return data

    def _path(self, path: str, repo: str, **numbers: int) -> str:
        return path.format(repo=repo, id=quote(repo, safe=""), most=self._settings.code_host_most, **numbers)
