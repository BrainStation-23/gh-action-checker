"""Reads the repos in the background and always has an answer: the last good one, or "waiting"."""

from __future__ import annotations

import threading
import time
from collections.abc import Callable, Iterator, Sequence
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import PurePosixPath
from typing import Final

from app.contracts import Answer, Asking, BadQuestion, File, Json, NoAnswer, RepoRef, Share
from app.enums import ModelSource, RepoPart, RepoState, Strength, ToolKind, UseKind
from app.modules.activity.browse import PARTS, picture
from app.modules.activity.git import GitCopy, GitError
from app.modules.activity.likeness import PRINTS, Likeness, Side, beside
from app.modules.activity.origins import origins
from app.modules.activity.reader import RepoReader
from app.settings import Settings
from app.support.answers import pack
from app.support.journal import Journal, reason
from app.support.kept import Kept
from app.support.parts import BROKEN
from app.support.rounds import Follower, Rounds

log = Journal("activity")
HELD: Final = frozenset({"written_commits", "tech", "growth", "grown", "made", PRINTS})
"""Kept for other answers, left out of the activity page's own."""
LISTED_COMMITS, LEAST_COMMITS = 3000, 10
"""The newest commits all repos share in the answer for the pages about everyone, and how many each has at least."""
PICTURES: Final = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".svg": "image/svg+xml",
}
LAID_BYTES: Final = 2_000_000
"""How much of the pairs laid side by side stays in memory."""
AT_ONCE: Final = 3
"""How many readers may have git look something up at the same time."""


def _used_models(found: Json) -> list[Json]:
    """Each model once, by its surest find. One that is only mentioned was not used."""
    models: dict[str, Json] = {}
    for one in found.get("models", []):
        if one["source"] != ModelSource.MENTION:
            models.setdefault(one["model"], one)
    return list(models.values())


def _proofs(found: Json) -> Json:
    """What shows each tool and each model best, and how often."""
    tools = {tool["key"]: {"kind": tool["proofs"][0]["kind"], "count": tool["proofs"][0]["count"]} for tool in found.get("tools", [])}
    return {**tools, **{one["model"]: {"kind": one["source"], "count": one["count"]} for one in _used_models(found)}}


def _uses(found: Json, kinds: dict[str, str]) -> dict[str, list[str]]:
    tools = [tool["key"] for tool in found.get("tools", []) if tool["strength"] != Strength.HINT]
    return {
        UseKind.ASSISTANT: [key for key in tools if kinds[key] == ToolKind.ASSISTANT],
        UseKind.METHOD: [key for key in tools if kinds[key] == ToolKind.METHOD],
        UseKind.MODEL: [one["model"] for one in _used_models(found)],
        UseKind.LANGUAGE: [one["name"] for one in found.get("languages", []) if one["code"]],
    }


def _shown(found: Json) -> Json:
    shown = {key: value for key, value in found.items() if key not in HELD}
    if BROKEN in shown:
        shown[BROKEN] = {key: number for key, number in shown[BROKEN].items() if key not in HELD}
    return shown


def _listed(found: Json, commits: int) -> Json:
    """A repo that lacks a count is no row beside the others, where it would pass for a zero. Its own page shows what there is."""
    if found.get(BROKEN):
        return {"state": RepoState.FAILED.value, BROKEN: found[BROKEN]}
    if "claims" not in found:
        return found
    return {
        **found,
        "latest": found["latest"][:commits],
        "touched": [],
        "ways": [{**way, "samples": []} for way in found["ways"]],
        "claims": {**found["claims"], "list": []},
    }


def _grown(found: Json) -> Json:
    if "growth" in found.get(BROKEN, {}):
        return {"state": RepoState.FAILED.value}
    return {"state": found.get("state", RepoState.WAITING.value), **found.get("growth", {})}


class Activity(Follower):
    """The counts of every followed repo, kept current by one thread."""

    def __init__(self, settings: Settings, reader: RepoReader | None = None, load: Callable[[], RepoReader] = RepoReader.from_files) -> None:
        super().__init__(Rounds("activity", settings.activity_minutes, self.refresh, by_clock=settings.auto_sync))
        self._settings = settings
        self._load = load
        self._unfit = ""
        """Why there are no rules, as the log was told."""
        self._reader = reader or self._loaded()
        self._lock = threading.Lock()
        self._repos: tuple[RepoRef, ...] = ()
        self._found: dict[str, Json] = {}
        self._seen: dict[str, tuple[RepoRef, str]] = {}
        self._looked: Kept[tuple[int, RepoRef, RepoPart, Asking], Answer] = Kept(settings.repo_cache_bytes, lambda answer: len(answer.body) + len(answer.packed))
        self._looking = threading.BoundedSemaphore(AT_ONCE)
        self._likeness = Likeness()
        self._laid: Kept[tuple[int, str, str], Answer] = Kept(LAID_BYTES, lambda answer: len(answer.body) + len(answer.packed))

    def _loaded(self) -> RepoReader | None:
        """The rules, or None while a file of theirs is broken: the site shows the rest, and `follow` tries again."""
        try:
            return self._load()
        except Exception as error:
            why = reason(error)
            if why != self._unfit:
                log.warn("the git history is left out, its rules were not understood", error, hint="tried again when a file changes")
            self._unfit = why
            return None

    @property
    def ready(self) -> bool:
        return self._reader is not None

    def follow(self, repos: Sequence[RepoRef]) -> None:
        """Called when the files changed, so rules that were broken are read again."""
        wanted, waited = tuple(repos), self._reader is None
        if waited:
            self._reader = self._loaded()
        if waited and self._reader:
            log.note("the git history is back", "its rules are fine again")
            self._revision += 1
        elif wanted == self._repos:
            return
        self._repos = wanted
        self._let_go()
        self._rounds.wake()

    def _let_go(self) -> None:
        """Nothing is kept of whoever is not followed any more."""
        followed = {ref.learner for ref in self._repos}
        with self._lock:
            self._found = {learner: one for learner, one in self._found.items() if learner in followed}
            self._seen = {learner: one for learner, one in self._seen.items() if learner in followed}

    def _about(self) -> Json:
        return self._reader.about() if self._reader else {"tools": []}

    def report(self) -> Json:
        with self._lock:
            found = {ref.learner: self._found.get(ref.learner, {"state": RepoState.WAITING.value}) for ref in self._repos}
        return {
            **self._about(),
            "minutes": self._settings.activity_minutes if self._settings.auto_sync else 0,
            "learners": {learner: _shown(one) for learner, one in found.items()},
        }

    def listed(self, report: Json) -> Json:
        """The report for the pages about everyone: what only a repo's own page shows stays out, so many repos are still a small answer."""
        learners = report["learners"]
        commits = max(LEAST_COMMITS, LISTED_COMMITS // max(1, len(learners)))
        return {**report, "learners": {learner: _listed(one, commits) for learner, one in learners.items()}}

    def commits(self) -> dict[str, list[Json]]:
        with self._lock:
            return {ref.learner: self._found.get(ref.learner, {}).get("written_commits", []) for ref in self._repos}

    def tech(self) -> dict[str, list[Json]]:
        with self._lock:
            return {ref.learner: self._found.get(ref.learner, {}).get("tech", []) for ref in self._repos}

    def made(self) -> dict[str, str]:
        with self._lock:
            return {ref.learner: self._found.get(ref.learner, {}).get("made", "") for ref in self._repos}

    def uses(self) -> Json:
        """What each repo is worked on with: the pages filter by it."""
        about = self._about()
        kinds, makers = {tool["key"]: tool["kind"] for tool in about["tools"]}, about.get("makers", {})
        with self._lock:
            found = {ref.learner: self._found.get(ref.learner, {}) for ref in self._repos}
        return {
            "learners": {ref.learner: found[ref.learner].get("tech", []) for ref in self._repos},
            "tools": about["tools"],
            "models": {one["model"]: makers[one["maker"]] for repo in found.values() for one in _used_models(repo)},
            "proofs": {learner: _proofs(one) for learner, one in found.items()},
            "uses": {learner: _uses(one, kinds) for learner, one in found.items()},
        }

    def growth(self) -> Json:
        with self._lock:
            found = {ref.learner: self._found.get(ref.learner, {}) for ref in self._repos}
        return {"learners": {learner: _grown(one) for learner, one in found.items()}}

    def grown(self, learner: str, branch: str) -> Answer | None:
        """Every commit of a branch and what stood after it; without a name, of the branch that is marked."""
        with self._lock:
            grown: dict[str, Answer] = self._found.get(learner, {}).get("grown", {})
        if branch and grown and branch not in grown:
            raise BadQuestion("branch")
        return grown.get(branch) if branch else next(iter(grown.values()), None)

    def alike(self) -> Json:
        return self._likeness.report()

    def beside(self, one: str, other: str) -> Answer | None:
        refs = {ref.learner: ref for ref in self._repos}
        with self._lock:
            prints = {learner: found[PRINTS] for learner, found in self._found.items() if PRINTS in found}
        if one == other or self._reader is None or not {one, other} <= refs.keys() & prints.keys():
            return None
        if refs[one].module != refs[other].module:
            return None
        key = (self._revision, one, other)
        found = self._laid.get(key)
        if found is None:
            every = [prints[ref.learner] for ref in self._repos if ref.module == refs[one].module and ref.learner in prints]
            with self._turn():
                sides = self._side(refs[one]), self._side(refs[other])
                found = pack(beside(sides, (prints[one], prints[other]), every, self._reader.alike))
            self._laid.put(key, found)
        return found

    def _side(self, ref: RepoRef) -> Side:
        copy = self._copy(ref, min(self._settings.git_seconds, self._settings.page_seconds))
        return Side(copy, copy.last(ref.commit, ref.until))

    def look(self, learner: str, part: RepoPart, asked: Asking) -> Answer | None:
        ref, copy = self._ref_of(learner), self._copy_of(learner)
        if ref is None or copy is None:
            return None
        key = (self._revision, ref, part, asked)
        found = self._looked.get(key)
        if found is None:
            with self._turn():
                found = pack(self._part(ref, copy, part, asked))
            self._looked.put(key, found)
        return found

    def _part(self, ref: RepoRef, copy: GitCopy, part: RepoPart, asked: Asking) -> Json:
        if part is RepoPart.WORK:
            return self._work(ref, copy, asked)
        return origins(copy, ref) if part is RepoPart.ORIGINS else PARTS[part](copy, asked)

    def _work(self, ref: RepoRef, copy: GitCopy, asked: Asking) -> Json:
        """One branch counted the way the repo is: up to the lock date, and without the modules before this one. Without a name, the repo itself."""
        if not asked.ref:
            with self._lock:
                return _shown(self._found.get(ref.learner, {"state": RepoState.WAITING.value}))
        if self._reader is None:
            raise NoAnswer("the rules are broken")
        if asked.ref not in copy.branches():
            raise BadQuestion("ref")
        copy.share = ref.share
        tip = copy.narrow(asked.ref)
        found = self._reader.count(copy, ref.commit if asked.ref == ref.share.branch else tip, ref.until)
        return {"state": RepoState.READY.value, "folder": copy.share.folder, **_shown(found)}

    def picture(self, learner: str, asked: Asking) -> File | None:
        media = PICTURES.get(PurePosixPath(asked.path).suffix.lower())
        copy = self._copy_of(learner)
        if copy is None or media is None:
            return None
        with self._turn():
            body = picture(copy, asked)
        return File(PurePosixPath(asked.path).name, media, body)

    @contextmanager
    def _turn(self) -> Iterator[None]:
        """One of the few lookups at a time. Whoever waits too long is told so instead of waiting on."""
        if not self._looking.acquire(timeout=self._settings.page_seconds):
            raise NoAnswer("too many lookups at once")
        try:
            yield
        except BadQuestion:
            raise
        except (GitError, ValueError, LookupError, StopIteration) as error:
            log.warn("git did not answer a lookup", error)
            raise NoAnswer("git") from error
        finally:
            self._looking.release()

    def _ref_of(self, learner: str) -> RepoRef | None:
        return next((ref for ref in self._repos if ref.learner == learner), None)

    def _copy_of(self, learner: str) -> GitCopy | None:
        """The whole repo, to look around in."""
        ref = self._ref_of(learner)
        try:
            copy = self._copy(ref, min(self._settings.git_seconds, self._settings.page_seconds)) if ref else None
            if copy:
                copy.share = Share(copy.share.branch)
        except GitError:
            return None
        return copy if copy and copy.exists else None

    def _copy(self, ref: RepoRef, seconds: int = 0) -> GitCopy:
        settings = self._settings
        return GitCopy(settings.activity_dir, ref.repo, seconds or settings.git_seconds, settings.git_retries, settings.code_host.clone(ref.repo), ref.share)

    def start(self) -> None:
        self._rounds.start()

    def again(self) -> None:
        """Looks at every repo now instead of at the next round."""
        self._rounds.wake()

    def again_if_due(self) -> None:
        self._rounds.wake_if_due()

    def refresh(self, full: bool = True) -> None:
        """What is on disk first, so a restart shows numbers at once; then what is new on the host. Not `full`: only repos with no copy yet."""
        if self._reader is None:
            return
        self.read_kept()
        reached = self._read_all(lambda ref: full or not self._copy(ref).exists)
        self._online = any(reached) or not reached

    def read_kept(self) -> None:
        """Only what is on disk, now: for a command that ends."""
        self._read_all(lambda _: False)

    def _read_all(self, wanted: Callable[[RepoRef], bool]) -> list[bool]:
        """A repo that holds the work of two modules is fetched once and read for each."""
        repos, fetched = self._repos, set[str]()
        reached = []
        for index, ref in enumerate(repos, 1):
            reached.append(self._read(ref, f"{index} of {len(repos)}", fetch=ref.repo not in fetched and wanted(ref)))
            if reached[-1]:
                fetched.add(ref.repo)
        if self._reader:
            with self._lock:
                found = self._found
            self._likeness.compare(repos, found, self._reader.alike, self._revision)
        return reached

    def _read(self, ref: RepoRef, place: str = "", *, fetch: bool) -> bool:
        """Keeps what the repo says now. False when it could not be read; the others are still read."""
        started = time.monotonic()
        try:
            copy = self._copy(ref)
            if fetch:
                copy.fetch()
            if not copy.exists:
                return False
            state = (ref, copy.refs())
            if self._seen.get(ref.learner) == state:
                return True
            if self._reader is None:
                return False
            found = self._reader.read(copy, ref.commit, ref.until)
        except (GitError, OSError, ValueError) as error:
            log.warn("a repo was not read", error, repo=place)
            self._fail(ref.learner)
            return False
        except Exception as error:
            log.fault("a repo was not understood", error, repo=place)
            self._fail(ref.learner)
            return False
        self._seen[ref.learner] = state
        self._keep(ref.learner, {"state": RepoState.READY.value, "at": datetime.now(UTC).isoformat(timespec="seconds"), **found})
        log.note("a repo was read", "it is new or has changed", repo=place, took_ms=round((time.monotonic() - started) * 1000))
        return True

    def _fail(self, learner: str) -> None:
        if self._found.get(learner, {}).get("state") != RepoState.READY.value:
            self._keep(learner, {"state": RepoState.FAILED.value})

    def _keep(self, learner: str, data: Json) -> None:
        with self._lock:
            if self._found.get(learner) == data:
                return
            self._found = {**self._found, learner: data}
            self._revision += 1
