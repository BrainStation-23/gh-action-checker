"""Keeps what the code host says about each followed repo in the store, so a restart asks nothing it already knows."""

from __future__ import annotations

import threading
import time
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Final
from urllib.parse import quote

from app.contracts import Json, RepoRef, Share
from app.enums import RepoState
from app.modules.host.client import Api, HostError, LimitReached
from app.modules.host.facts import HELD, Dialect, Part, runs_of
from app.settings import Settings
from app.support.journal import Journal
from app.support.reading import whole
from app.support.repos import folder_name, is_repo
from app.support.rounds import Rounds
from app.support.stores import Store

log = Journal("host")
AGAIN: Final = 10
"""Times `refresh_seconds` before a repo is asked about again because someone pressed the button."""
KEPT: Final = 5
"""Raised when the shape of what is kept changes: an older file is shown until the host is asked again."""
WHOLE: Final = Share()
CHECKER: Final = "checker"
"""The checker's own repo, where a learner's id would stand."""


def _for_page(one: Json) -> Json:
    """The runs under the page's name for them. What an older version kept may have the newest alone."""
    if "runs" not in one:
        return one
    runs = {key: value for key, value in one["runs"].items() if key != HELD}
    return {**one, "runs": {**runs, "last": one["runs"].get(HELD, runs.get("last", []))}}


class HostNews:
    def __init__(self, settings: Settings, dialect: Dialect, api: Api, store: Store, own: str = "") -> None:
        self._parts = dialect.parts
        self._settings = settings
        self._api = api
        self._store = store
        self._own = own
        """The checker's own repo, asked about first."""
        self._group = settings.code_host.key
        self._lock = threading.Lock()
        self._repos: tuple[RepoRef, ...] = ()
        self._found: dict[str, Json] = {}
        self._revision = 0
        self._online = True
        self._soonest = 0.0
        self._rounds = Rounds("host", settings.code_host_minutes, self.refresh, by_clock=settings.auto_sync)

    @property
    def revision(self) -> int:
        return self._revision

    @property
    def ready(self) -> bool:
        """It needs no rules of its own."""
        return True

    @property
    def running(self) -> bool:
        return self._rounds.running

    @property
    def busy(self) -> bool:
        return self._rounds.busy

    @property
    def online(self) -> bool:
        return self._online

    def start(self) -> None:
        self._rounds.start()

    def follow(self, repos: Sequence[RepoRef]) -> None:
        wanted = tuple(repos)
        if wanted == self._repos:
            return
        self._repos = wanted
        followed = {self._own, *(ref.repo for ref in wanted)}
        with self._lock:
            self._found = {repo: one for repo, one in self._found.items() if repo in followed}
        self._rounds.wake()

    def report(self) -> Json:
        with self._lock:
            found = {ref.learner: self._told(ref.repo, ref.share) for ref in self._repos}
            checker = self._told(self._own)
        return {
            "minutes": self._settings.code_host_minutes if self._settings.auto_sync else 0,
            "most": self._settings.code_host_most,
            "signed": bool(self._settings.code_host_token),
            "checker": _for_page(checker),
            "learners": {learner: _for_page(one) for learner, one in found.items()},
        }

    def runs(self) -> dict[str, list[Json]]:
        with self._lock:
            told = {"": self._told(self._own), **{ref.learner: self._told(ref.repo, ref.share) for ref in self._repos}}
        return {learner: one.get("runs", {}).get(HELD, []) for learner, one in told.items()}

    def _told(self, repo: str, share: Share = WHOLE) -> Json:
        """What is known of a repo; where it holds the work of several modules, only the runs of this one."""
        one = self._found.get(repo, {"state": RepoState.WAITING.value})
        return {**one, "runs": runs_of(one["runs"], share, one.get("about", {}).get("branch", ""))} if "runs" in one else one

    def again(self) -> None:
        """Asks about every repo now, except those asked a moment ago: a round takes from the hourly limit."""
        self._soonest = time.time() - self._settings.refresh_seconds * AGAIN
        self._rounds.wake()

    def again_if_due(self) -> None:
        self._rounds.wake_if_due()

    def repo_of(self, learner: str) -> str | None:
        """The repo behind a learner's id, or the checker's own."""
        if learner == CHECKER:
            return self._own or None
        return next((ref.repo for ref in self._repos if ref.learner == learner and is_repo(ref.repo)), None)

    def own_runs(self, learner: str, found: list[Json]) -> list[Json]:
        """Of a repo's newest runs those of this learner's project."""
        ref = next((ref for ref in self._repos if ref.learner == learner), None)
        if ref is None:
            return found
        usual = self._found.get(ref.repo, {}).get("about", {}).get("branch", "")
        own: list[Json] = runs_of({HELD: found}, ref.share, usual)[HELD]
        return own

    def refresh(self, full: bool = True) -> float | None:
        """The seconds until the rest can be asked, when the limit ended the round. Not `full`: only repos nobody asked about yet."""
        followed = [repo for repo in (self._own, *(ref.repo for ref in self._repos)) if repo]
        for repo in followed:
            if not is_repo(repo):
                self._fail(repo)
        saved = {repo: self._recalled(repo) for repo in followed if is_repo(repo)}
        for index, (repo, one) in enumerate(saved.items(), 1):
            if self._is_known(one) and (not full or self._is_new(one)):
                continue
            place = f"{index} of {len(saved)}"
            try:
                self._ask(repo, one)
                self._online = True
            except LimitReached:
                log.warn("the host's hourly limit is reached", "this repo and the rest wait for the next round", repo=place)
                return self._api.seconds_left() + 5
            except HostError as error:
                log.warn("the host said nothing about a repo", error, repo=place)
                self._online = bool(str(error).isdigit())
                self._fail(repo)
            except Exception as error:
                log.fault("what the host said about a repo was not understood", error, repo=place)
                self._fail(repo)
        return None

    def _is_new(self, one: Json) -> bool:
        since = max(time.time() - self._settings.code_host_minutes * 60, self._soonest)
        return bool(one["asked"] > since)

    def _is_known(self, one: Json) -> bool:
        return bool(one["asked"]) and len(one["parts"]) == len(self._parts)

    def _ask(self, repo: str, saved: Json) -> None:
        for name, part in self._parts.items():
            try:
                self._ask_part(repo, saved, name, part)
            except (LimitReached, HostError):
                raise
            except Exception as error:
                log.fault("a part of what the host said was not understood", error, about=name, hint="the last one stays")
        if len(saved["parts"]) < len(self._parts):
            self._fail(repo)
        saved["asked"] = time.time()
        self._store.put(self._group, folder_name(repo), saved)
        self._show(repo, saved)

    def _ask_part(self, repo: str, saved: Json, name: str, part: Part) -> None:
        known = saved["parts"].get(name, {})
        reply = self._api.get(part.path.format(repo=repo, id=quote(repo, safe=""), most=self._settings.code_host_most), known.get("etag", ""))
        if reply.data is None:
            return
        saved["parts"][name] = {"etag": reply.etag, "data": part.keep(reply.data)}

    def _recalled(self, repo: str) -> Json:
        """What was kept about a repo, already shown. What nobody understands is asked for again."""
        try:
            saved = self._load(repo)
            if saved["parts"]:
                self._show(repo, saved)
        except Exception as error:
            log.warn("what was kept about a repo was not understood", error)
            return {"kept": KEPT, "asked": 0.0, "parts": {}}
        return saved

    def _load(self, repo: str) -> Json:
        empty: Json = {"kept": KEPT, "asked": 0.0, "parts": {}}
        saved = whole(self._store.get(self._group, folder_name(repo)), empty)
        if saved.get("kept") == KEPT:
            return {**empty, **saved}
        parts = {name: {"data": part["data"]} for name, part in saved.get("parts", {}).items() if "data" in part}
        return {**empty, "parts": parts}

    def _show(self, repo: str, saved: Json) -> None:
        parts = {name: part["data"] for name, part in saved["parts"].items()}
        if len(parts) < len(self._parts):
            return
        if not all(isinstance(part, dict) for part in parts.values()):
            raise TypeError("a part is no mapping")
        asked_at = datetime.fromtimestamp(saved["asked"], UTC).isoformat(timespec="seconds")
        talk = parts.pop("talk", {})
        self._keep(repo, {"state": RepoState.READY.value, "at": asked_at, **parts, **talk})

    def _fail(self, repo: str) -> None:
        if self._found.get(repo, {}).get("state") != RepoState.READY.value:
            self._keep(repo, {"state": RepoState.FAILED.value})

    def _keep(self, repo: str, data: Json) -> None:
        with self._lock:
            if self._found.get(repo) == data:
                return
            self._found = {**self._found, repo: data}
            self._revision += 1
