"""Why marks changed: the results that every check saved in this repo's own history, one compared with the next."""

from __future__ import annotations

import json
import threading
import time
from collections import defaultdict
from collections.abc import Mapping, Sequence
from functools import partial
from typing import Final

from state import CHECKER_FILES

from app.contracts import Answer, Json
from app.enums import Lang, RepoState
from app.modules.activity.browse import main_branch
from app.modules.activity.git import GitCopy, GitError
from app.modules.activity.shifts import Meanwhile, Shift, Version, shifts_of, version_of
from app.settings import Settings
from app.support.answers import pack, words
from app.support.journal import Journal
from app.support.rounds import Follower, Rounds
from app.support.said import said

log = Journal("past")
MOST_VERSIONS: Final = 80
"""The newest checks of a module that are looked at."""
MOST_LISTED: Final = 12
"""The checks the page about a module can choose from."""
MOST_BYTES: Final = 8_000_000
MOST_CHANGES: Final = 5
"""Changes of the checker that are named; the rest are counted."""
SETTINGS: Final = "config/settings.conf"
RECORD, CELL = "\x1e", "\x1f"


def head_of(copy: GitCopy) -> str:
    heads = copy.branches()
    return heads.get(main_branch(heads), "")


class History:
    """The copy of this repo's main branch: which check saved what, and when the checker itself was changed."""

    def __init__(self, copy: GitCopy) -> None:
        self._copy = copy
        self.head = head_of(copy)
        self._saved: dict[str, list[str]] = {}
        """The commits that wrote a file under modules/, the newest first."""
        self._place: dict[str, int] = {}
        self._changes: dict[tuple[str, str, str], list[Json]] = {}
        self._read()

    def _read(self) -> None:
        if not self.head:
            return
        told = self._copy.run("log", "--first-parent", "-m", "--name-only", f"--format={RECORD}%H", self.head, "--", "modules")
        saved = defaultdict(list)
        for place, record in enumerate(told.split(RECORD)[1:]):
            commit, _, paths = record.partition("\n")
            self._place[commit] = place
            for path in filter(None, paths.split("\n")):
                saved[path].append(commit)
        self._saved = dict(saved)

    def versions(self, module: str) -> list[str]:
        """Where the module's results were saved, the oldest first."""
        return self._saved.get(f"modules/{module}/site.json", [])[:MOST_VERSIONS][::-1]

    def results(self, module: str, commit: str) -> Json:
        found: Json = json.loads(self._copy.text(commit, f"modules/{module}/site.json", MOST_BYTES))
        return found

    def _checked(self, module: str, learner: str, version: str) -> str:
        """The commit that saved the check a version shows of a learner: who was not checked again keeps an older one."""
        saved = self._saved.get(f"modules/{module}/results/{learner}.json", [])
        return next((commit for commit in saved if self._place[commit] >= self._place[version]), version)

    def _entry(self, module: str, learner: str, commit: str) -> str:
        """What was asked for in a check, without the checker; empty when an old check did not write it down."""
        path = f"modules/{module}/results/{learner}.json"
        if commit not in self._saved.get(path, []):
            return ""
        return str(json.loads(self._copy.text(commit, path, MOST_BYTES)).get("asked", ""))

    def between(self, module: str, learner: str, before: Version, after: Version) -> Meanwhile:
        """The checker's changes since the learner's check before. One who was only counted again: since the count before."""
        if not before.commit or not after.commit:
            return Meanwhile((), lambda: False)
        old, new = (self._checked(module, learner, one.commit) for one in (before, after))
        since = before.commit if old == new else old
        key = module, since, after.commit
        if key not in self._changes:
            self._changes[key] = self._changed(*key)
        return Meanwhile(self._changes[key], partial(self._is_other_entry, module, learner, old, new))

    def _is_other_entry(self, module: str, learner: str, old: str, new: str) -> bool:
        before, after = (self._entry(module, learner, commit) for commit in (old, new))
        return bool(before and after) and before != after

    def _changed(self, module: str, since: str, until: str) -> list[Json]:
        paths = [f":(glob){path}" for path in (*CHECKER_FILES, SETTINGS, f"modules/{module}/module.yml")]
        told = self._copy.run("log", "--no-merges", f"--format=%H{CELL}%cI{CELL}%s", f"{since}..{until}", "--", *paths)
        rows = (row.split(CELL, 2) for row in told.splitlines())
        return [{"id": commit, "made": made, "said": title} for commit, made, title in rows]


class Past(Follower):
    """Keeps every change of the marks. The history is asked for when there is no copy, or when the files here are newer."""

    def __init__(self, settings: Settings, repo: str) -> None:
        super().__init__(Rounds("past", settings.activity_minutes, self.refresh, by_clock=settings.auto_sync))
        self._settings = settings
        self._repo = repo
        self._lock = threading.Lock()
        self._modules: Mapping[str, Version] = {}
        """The results as the files here have them."""
        self._seen: dict[tuple[str, str], Version | None] = {}
        self._history: History | None = None
        self._state = RepoState.WAITING
        self._shifts: Mapping[str, list[Shift]] = {}

    def start(self) -> None:
        self._rounds.start()

    def again(self) -> None:
        self._rounds.wake()

    def again_if_due(self) -> None:
        self._rounds.wake_if_due()

    def follow(self, modules: Sequence[Json]) -> None:
        """Called when the files changed."""
        now = {module["key"]: version_of(module, "") for module in modules}
        if now != self._modules:
            self._modules = now
            self._rounds.wake()

    def refresh(self, full: bool = True) -> None:
        """What is on disk first, then what is new on the host."""
        started = time.monotonic()
        try:
            copy = self._copy()
            behind = self.read_kept()
            if full or behind:
                copy.fetch()
                self._look(copy)
            self._online = True
            log.note("the history of the marks was read", "it is new or has changed", took_ms=round((time.monotonic() - started) * 1000))
        except (GitError, OSError, ValueError, KeyError, TypeError) as error:
            log.warn("the history of the marks was not read", error, hint="the marks themselves are not touched by this")
            self._online = False
            if self._state is not RepoState.READY:
                self._keep(RepoState.FAILED, {})

    def read_kept(self) -> bool:
        """What the copy on disk tells, without asking the host. True when it lacks what the files here have."""
        return self._look(self._copy())

    def _copy(self) -> GitCopy:
        settings = self._settings
        return GitCopy(settings.activity_dir, self._repo, settings.git_seconds, settings.git_retries, settings.code_host.clone(self._repo))

    def _look(self, copy: GitCopy) -> bool:
        if not copy.exists:
            return True
        if not self._history or self._history.head != head_of(copy):
            self._history = History(copy)
        history = self._history
        found, behind = {}, False
        for module, now in self._modules.items():
            versions, whole = self._versions(history, module, now)
            behind = behind or not whole
            found[module] = shifts_of(versions, partial(history.between, module))
        self._keep(RepoState.READY, found)
        return behind

    def _versions(self, history: History, module: str, now: Version) -> tuple[list[Version], bool]:
        """Every check up to the one the site shows. Results the history does not have yet stand at the end."""
        read = [self._version(history, module, commit) for commit in history.versions(module)]
        past = [one for one in read if one and one.moment <= now.moment]
        whole = bool(past) and past[-1].moment == now.moment and past[-1].learners == now.learners
        return (past if whole else [*past, now]), whole

    def _version(self, history: History, module: str, commit: str) -> Version | None:
        """A commit never changes, so each is read once. One that is broken is passed over."""
        key = module, commit
        if key not in self._seen:
            try:
                self._seen[key] = version_of(history.results(module, commit), commit)
            except (ValueError, KeyError, TypeError, AttributeError) as error:
                log.warn("the results of an older check were not understood", error, module=module)
                self._seen[key] = None
        return self._seen[key]

    def _keep(self, state: RepoState, shifts: Mapping[str, list[Shift]]) -> None:
        with self._lock:
            if (state, shifts) == (self._state, self._shifts):
                return
            self._state, self._shifts = state, shifts
            self._revision += 1

    def report(self) -> Json:
        """The newest checks that moved anyone's marks, by module."""
        with self._lock:
            return {"state": self._state.value, "modules": {key: _checks(shifts) for key, shifts in self._shifts.items()}}

    def one(self, learner: str, lang: Lang) -> Answer | None:
        """Every change of one learner's marks with what was found, the newest first. None when nobody has that id."""
        with self._lock:
            state, shifts = self._state, [shift for found in self._shifts.values() for shift in found if shift.learner == learner]
        known = any(learner in version.learners for version in self._modules.values())
        return pack({"state": state.value, "changes": [_told(shift, lang) for shift in reversed(shifts)]}) if known else None


def _row(shift: Shift) -> Json:
    return {
        "before": shift.before["percent"] if shift.before else None,
        "after": shift.after["percent"],
        "causes": [cause.value for cause in shift.causes],
    }


def _checks(shifts: Sequence[Shift]) -> list[Json]:
    checks: dict[str, Json] = {}
    for shift in reversed(shifts):
        version = shift.version
        check = checks.setdefault(version.commit, {"id": version.commit, "at": version.moment, "run": version.run, "learners": []})
        items = [{"key": item["key"], "points": item["points"]} for item in shift.items if item["points"]]
        check["learners"].append({"learner": shift.learner, **_row(shift), "items": items})
    return list(checks.values())[:MOST_LISTED]


def _told(shift: Shift, lang: Lang) -> Json:
    say, names = said(lang), words(f"{lang}.text")
    items = [{**item, "title": names.get(item["title"], item["title"]), "detail": [say.text(detail) if detail else "" for detail in item["detail"]]} for item in shift.items]
    return {
        "at": shift.version.moment,
        "run": shift.version.run,
        **_row(shift),
        "commits": [shift.before["commit"] if shift.before else "", shift.after["commit"]],
        "checker": list(shift.checker[:MOST_CHANGES]),
        "more": max(0, len(shift.checker) - MOST_CHANGES),
        "items": items,
    }
