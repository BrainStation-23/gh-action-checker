"""How a repo grew: what stood after every commit of a branch, what was there for the first time, and six measured signs."""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Iterable, Iterator, Mapping, Sequence
from dataclasses import dataclass, replace
from datetime import datetime
from itertools import accumulate
from typing import Final, Self

from app.contracts import Answer, Json
from app.enums import CommitKind, CommitSize, FileKind, GrowthSign, Milestone
from app.modules.activity.code import count_files
from app.modules.activity.git import GitCopy
from app.modules.activity.history import Change, Commit, kind_of
from app.modules.activity.work import SHA, TITLE, WorkRules
from app.support.answers import pack

type Sizes = tuple[int, ...]
"""Lines by kind of file, in the order of FileKind."""

MOST_HEADS: Final = 30
NAMED: Final = 3
"""How many of the files of a commit are named, the most changed first."""
PATH: Final = 160
POINTS: Final = 60
"""How many points the small picture of a repo has at most."""
BY_KIND: Final = {FileKind.CODE: Milestone.CODE, FileKind.TEST: Milestone.TEST}


@dataclass(frozen=True, slots=True)
class GrowthRules:
    work: WorkRules
    firsts: tuple[tuple[Milestone, re.Pattern[str]], ...]
    steps: int
    branches: int

    @classmethod
    def read(cls, data: Json, work: WorkRules) -> Self:
        firsts = tuple((Milestone(key), re.compile(pattern)) for key, pattern in data["firsts"].items())
        return cls(work, firsts, data["limits"]["steps"], data["limits"]["branches"])

    def shown_by(self, path: str, kind: FileKind) -> Iterator[Milestone]:
        if kind in BY_KIND:
            yield BY_KIND[kind]
        yield from (one for one, pattern in self.firsts if pattern.search(path))


@dataclass(frozen=True, slots=True)
class Mark:
    """The commit that was checked, and the lock date as a time with its zone."""

    checked: str = ""
    until: str = ""

    def is_checked(self, commit: Commit) -> bool:
        return bool(self.checked) and commit.sha.startswith(self.checked)

    def is_late(self, commit: Commit) -> bool:
        if not self.until:
            return False
        return commit.made > datetime.fromisoformat(self.until)


@dataclass(frozen=True, slots=True)
class Step:
    """One commit and what stood after it."""

    commit: Commit
    kind: CommitKind
    size: CommitSize
    mine: tuple[Change, ...]
    fresh: Counter[FileKind]
    """Lines it added, by kind of file; a kind it only took lines from is there with a zero."""
    removed: int
    sizes: Sizes
    firsts: tuple[Milestone, ...]

    @property
    def added(self) -> int:
        return self.fresh.total()


class _Tree:
    """The lines of every file, carried from one commit to the next. `stood` is what was there before the first."""

    def __init__(self, rules: GrowthRules, stood: Mapping[str, int]) -> None:
        self._code = rules.work.code
        self._lines = dict(stood)
        self._kinds: dict[str, FileKind | None] = {}
        self._sizes: Counter[FileKind] = Counter()
        for path, lines in stood.items():
            self._count(path, lines)

    def kind(self, path: str) -> FileKind | None:
        """What an own file is for; None for one a tool or a build put there."""
        if path not in self._kinds:
            self._kinds[path] = self._code.language(path)[1] if self._code.own(path) else None
        return self._kinds[path]

    def after(self, commit: Commit) -> Sizes:
        held = [(change, self._lines.pop(change.before or change.path, 0)) for change in commit.changes]
        for change, lines in held:
            now = max(0, lines + change.added - change.removed)
            if now:
                self._lines[change.path] = now
            self._count(change.before or change.path, -lines)
            self._count(change.path, now)
        return tuple(self._sizes[kind] for kind in FileKind)

    def _count(self, path: str, lines: int) -> None:
        kind = self.kind(path)
        if kind:
            self._sizes[kind] += lines


def _step(commit: Commit, tree: _Tree, seen: set[Milestone], rules: GrowthRules) -> Step:
    typed = [(change, kind) for change in commit.changes if (kind := tree.kind(change.path))]
    fresh: Counter[FileKind] = Counter()
    for change, kind in typed:
        fresh[kind] += change.added
    removed = sum(change.removed for change, _ in typed)
    found = {one for change, kind in typed for one in rules.shown_by(change.path, kind)} - seen
    seen |= found
    return Step(
        commit,
        kind_of(commit.title, rules.work.aliases),
        rules.work.size(fresh.total() + removed),
        tuple(change for change, _ in typed),
        fresh,
        removed,
        tree.after(commit),
        tuple(one for one in Milestone if one in found),
    )


@dataclass(frozen=True, slots=True)
class Branch:
    """One line of history from its first commit to its last. A merge is no step: its lines were counted where they were written."""

    name: str
    tip: str
    steps: tuple[Step, ...]
    checked: int | None
    """The step that held when the repo was checked."""
    locked: int | None
    """The first step after the lock date. What is built on it is late too."""
    off: int = 0
    """How far the sum of the commits was from the real number of lines, which is what the last step says."""

    @property
    def counted(self) -> tuple[Step, ...]:
        return self.steps[: self.locked]

    @property
    def lines(self) -> int:
        return sum(self.steps[-1].sizes)


def _branch(name: str, tip: str, commits: Iterable[Commit], mark: Mark, rules: GrowthRules, stood: Mapping[str, int]) -> Branch:
    tree, seen = _Tree(rules, stood), set[Milestone]()
    steps: list[Step] = []
    checked = locked = None
    for commit in commits:
        if not commit.merge:
            if locked is None and mark.is_late(commit):
                locked = len(steps)
            steps.append(_step(commit, tree, seen, rules))
        if steps and mark.is_checked(commit):
            checked = len(steps) - 1
    return Branch(name, tip, tuple(steps), checked, locked)


def _ending_true(branch: Branch, copy: GitCopy, rules: GrowthRules) -> Branch:
    """A merge can change lines of its own, so the last step takes the real count."""
    real = count_files(copy, branch.tip, rules.work.code)["fileKinds"]
    sizes = tuple(real.get(kind.value, 0) for kind in FileKind)
    last = branch.steps[-1]
    if sizes == last.sizes:
        return branch
    return replace(branch, steps=(*branch.steps[:-1], replace(last, sizes=sizes)), off=abs(sum(sizes) - sum(last.sizes)))


def _stood(copy: GitCopy, commits: Sequence[Commit]) -> dict[str, int]:
    """The lines that were there before the first of these commits: an earlier module's work in the same repo."""
    return copy.lines(f"{commits[0].sha}^") if commits and commits[0].parents else {}


def _branches(copy: GitCopy, heads: dict[str, str], commits: Sequence[Commit], mark: Mark, rules: GrowthRules) -> list[Branch]:
    """The branch that is marked first, then the ones with the most in them."""
    known = {commit.sha: commit for commit in commits}
    newest = {commit.sha: place for place, commit in enumerate(commits)}
    names = sorted(heads, key=lambda name: newest.get(heads[name], len(newest)))[:MOST_HEADS]
    found = []
    for name in names:
        line = copy.run("rev-list", "--date-order", "--reverse", heads[name]).split()
        mine = [known[sha] for sha in line if sha in known]
        branch = _branch(name, heads[name], mine, mark, rules, _stood(copy, mine))
        if branch.steps:
            found.append(branch)
    found.sort(key=lambda one: (one.name != copy.share.branch, -one.lines, one.checked is None, -len(one.steps), one.name))
    return [_ending_true(branch, copy, rules) for branch in found[: rules.branches]]


def _signs(branch: Branch, rules: GrowthRules) -> Json:
    """Each sign as a part and its whole; None where there is nothing to measure."""
    steps = branch.counted
    added = sum(step.added for step in steps)
    days = {step.commit.written.date() for step in steps}
    code = next((index for index, step in enumerate(steps) if Milestone.CODE in step.firsts), None)
    docs = [step.fresh[FileKind.DOCS] for step in steps]
    coded = [step for step in steps if FileKind.CODE in step.fresh]
    found: dict[GrowthSign, tuple[int, int]] = {
        GrowthSign.STEPS: (max((step.added for step in steps), default=0), added),
        GrowthSign.SMALL: (sum(rules.work.is_small(step.size) for step in steps), len(steps)),
        GrowthSign.DAYS: (len(days), (max(days) - min(days)).days + 1 if days else 0),
        GrowthSign.DOCS: (sum(docs[:code]), sum(docs) if code is not None else 0),
        GrowthSign.TESTS: (sum(FileKind.TEST in step.fresh for step in coded), len(coded)),
        GrowthSign.KEPT: (min(added, sum(steps[-1].sizes)) if steps else 0, added),
    }
    return {sign.value: list(found[sign]) if found[sign][1] else None for sign in GrowthSign}


def _points(steps: Sequence[Step]) -> list[list[int]]:
    """Time and lines by kind, the last step of each stretch. A commit dated before the one it is built on stands with it."""
    times = list(accumulate((int(step.commit.written.timestamp()) for step in steps), max))
    stretch = max(1.0, (times[-1] - times[0]) / POINTS)
    last = {int((moment - times[0]) / stretch): index for index, moment in enumerate(times)}
    return [[times[index], *steps[index].sizes] for index in last.values()]


def _short(branch: Branch, mark: Mark, rules: GrowthRules) -> Json:
    """Its numbers are of what counts; the points go on to the last commit."""
    steps, counted = branch.steps, branch.counted
    return {
        "branch": branch.name,
        "commits": len(counted),
        "later": len(steps) - len(counted),
        "first": steps[0].commit.written.isoformat(),
        "last": steps[-1].commit.written.isoformat(),
        "sizes": list(counted[-1].sizes) if counted else [0 for _ in FileKind],
        "points": _points(steps),
        "signs": _signs(branch, rules),
        "until": mark.until,
    }


def _named(changes: Sequence[Change]) -> list[list[str | int]]:
    ranked = sorted(changes, key=lambda change: -(change.added + change.removed))
    return [[change.path[-PATH:], change.added, change.removed] for change in ranked[:NAMED]]


def _row(step: Step, people: dict[str, int], signed: frozenset[str]) -> Json:
    commit = step.commit
    title = commit.title
    return {
        "sha": commit.sha[:SHA],
        "at": commit.written.isoformat(),
        "who": people.setdefault(commit.author, len(people)),
        "title": title if len(title) <= TITLE else f"{title[: TITLE - 1]}…",
        "kind": step.kind.value,
        "size": step.size.value,
        "added": step.added,
        "removed": step.removed,
        "files": len(step.mine),
        "signed": commit.sha in signed,
        "sizes": list(step.sizes),
        "fresh": [step.fresh.get(kind) for kind in FileKind],
        "firsts": [one.value for one in step.firsts],
        "top": _named(step.mine),
    }


def _marked(branches: Sequence[Branch], own: str) -> frozenset[str]:
    """The branch the marks are for; when it is unknown, every one that holds the checked commit."""
    names = {branch.name for branch in branches}
    return frozenset({own} if own in names else {branch.name for branch in branches if branch.checked is not None})


def _whole(branch: Branch, beside: Sequence[Branch], own: str, signed: frozenset[str], mark: Mark, rules: GrowthRules) -> Json:
    """Every step of a branch. Of a very long one the first steps are left out; what they built stands in the first one shown."""
    skipped = max(0, len(branch.steps) - rules.steps)
    people: dict[str, int] = {}
    steps = [_row(step, people, signed) for step in branch.steps[skipped:]]
    marked = _marked(beside, own)

    def place(index: int | None) -> int | None:
        return None if index is None else max(0, index - skipped)

    return {
        "branch": branch.name,
        "branches": [{"name": one.name, "commits": len(one.steps), "checked": one.name in marked} for one in beside],
        "checked": place(branch.checked),
        "locked": place(branch.locked),
        "until": mark.until,
        "skipped": skipped,
        "off": branch.off,
        "signs": _signs(branch, rules),
        "few": dict(rules.work.sizes)[rules.work.small] or 0,
        "people": list(people),
        "steps": steps,
    }


def grow(
    copy: GitCopy, heads: dict[str, str], commits: Sequence[Commit], signed: frozenset[str], mark: Mark, rules: GrowthRules
) -> dict[str, Json | dict[str, Answer]]:
    """`growth`: the small picture of the first branch. `grown`: every step of each branch, as a ready reply. `commits` has late ones too."""
    branches = _branches(copy, heads, commits, mark, rules)
    if not branches:
        return {}
    return {
        "growth": _short(branches[0], mark, rules),
        "grown": {branch.name: pack(_whole(branch, branches, copy.share.branch, signed, mark, rules)) for branch in branches},
    }
