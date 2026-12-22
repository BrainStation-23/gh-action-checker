"""Reads the repos in the background and always has an answer: the last good one, or "waiting"."""

from __future__ import annotations

import logging
import threading
import time
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Final, Self

import yaml

from app.contracts import Json, RepoRef
from app.enums import RepoState
from app.modules.activity.code import CodeRules, count_files
from app.modules.activity.git import GitCopy, GitError
from app.modules.activity.history import HistoryRules, read_commits, summarise
from app.modules.activity.tools import ToolRules, detect, gather
from app.settings import RESOURCES, Settings

log = logging.getLogger("activity")
MOST_HEADS: Final = 30


class RepoReader:
    """Turns one repo's copy into its counts."""

    def __init__(self, code: CodeRules, history: HistoryRules, tools: ToolRules) -> None:
        self._code = code
        self._history = history
        self._tools = tools

    @classmethod
    def from_files(cls) -> Self:
        def load(name: str) -> Json:
            data: Json = yaml.safe_load((RESOURCES / "config" / name).read_text(encoding="utf-8"))
            return data

        rules = load("activity.yml")
        code = CodeRules.read(rules)
        history = HistoryRules(code.own, rules["aliases"], rules["limits"]["people"], rules["limits"]["files"])
        return cls(code, history, ToolRules.read(load("ai-tools.yml")))

    def catalogue(self) -> list[Json]:
        return self._tools.catalogue()

    def read(self, copy: GitCopy, checked: str) -> Json:
        heads = copy.heads()
        commits = read_commits(copy)
        if not commits:
            return {"commits": 0}
        evidence = gather(copy, commits, list(heads.values())[:MOST_HEADS], self._tools)
        found, signed = detect(evidence, self._tools)
        commit = checked if copy.has(checked) else commits[0].sha
        history = summarise(commits, signed, self._history)
        kept = {path for path, _ in copy.files(commit)}
        return {
            **history,
            "touched": [[path, count, path in kept] for path, count in history["touched"]],
            **count_files(copy, commit, self._code),
            **found,
            "branches": len(heads),
            "tags": copy.tags(),
        }


class Activity:
    """The counts of every followed repo, kept current by one thread."""

    def __init__(self, settings: Settings, reader: RepoReader) -> None:
        self._settings = settings
        self._reader = reader
        self._lock = threading.Lock()
        self._wake = threading.Event()
        self._repos: tuple[RepoRef, ...] = ()
        self._found: dict[str, Json] = {}
        self._seen: dict[str, tuple[str, dict[str, str]]] = {}
        self._revision = 0

    @property
    def revision(self) -> int:
        return self._revision

    def follow(self, repos: Sequence[RepoRef]) -> None:
        wanted = tuple(repos)
        if wanted == self._repos:
            return
        self._repos = wanted
        self._wake.set()

    def report(self) -> Json:
        with self._lock:
            learners = {ref.learner: self._found.get(ref.repo, {"state": RepoState.WAITING.value}) for ref in self._repos}
        return {"tools": self._reader.catalogue(), "minutes": self._settings.activity_minutes, "learners": learners}

    def start(self) -> None:
        threading.Thread(target=self._run, name="activity", daemon=True).start()

    def _run(self) -> None:
        while True:
            self._wake.clear()
            self.refresh()
            self._wake.wait(self._settings.activity_minutes * 60)

    def refresh(self) -> None:
        """What is on disk first, so a restart shows numbers at once; then what is new on GitHub."""
        repos = self._repos
        for ref in repos:
            self._read(ref, fetch=False)
        for ref in repos:
            self._read(ref, fetch=True)

    def _read(self, ref: RepoRef, *, fetch: bool) -> None:
        started = time.monotonic()
        try:
            copy = GitCopy(self._settings.activity_dir, ref.repo, self._settings.git_seconds)
            if fetch:
                copy.fetch()
            if not copy.exists:
                return
            state = (ref.commit, copy.heads())
            if self._seen.get(ref.repo) == state:
                return
            found = self._reader.read(copy, ref.commit)
        except (GitError, ValueError) as error:
            log.warning("repo %s was not read: %s", ref.repo, error)
            self._fail(ref.repo)
            return
        self._seen[ref.repo] = state
        self._keep(ref.repo, {"state": RepoState.READY.value, "at": datetime.now(UTC).isoformat(timespec="seconds"), **found})
        log.info("repo %s read in %.1f s", ref.repo, time.monotonic() - started)

    def _fail(self, repo: str) -> None:
        if self._found.get(repo, {}).get("state") != RepoState.READY.value:
            self._keep(repo, {"state": RepoState.FAILED.value})

    def _keep(self, repo: str, data: Json) -> None:
        with self._lock:
            if self._found.get(repo) == data:
                return
            self._found = {**self._found, repo: data}
            self._revision += 1
