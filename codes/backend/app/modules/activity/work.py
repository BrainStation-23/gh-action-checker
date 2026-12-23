"""What the work of a repo looks like commit by commit: its size, its kind and which files it went into."""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Final, Self

from app.contracts import Json
from app.enums import CommitKind, CommitSize, FileKind, Habit
from app.modules.activity.code import CodeRules
from app.modules.activity.history import Commit, kind_of

SHA: Final = 12
TITLE: Final = 160


@dataclass(frozen=True, slots=True)
class WorkRules:
    code: CodeRules
    aliases: dict[str, str]
    sizes: tuple[tuple[CommitSize, int | None], ...]
    small: CommitSize
    commits: int

    @classmethod
    def read(cls, data: Json, code: CodeRules) -> Self:
        sizes = tuple((size, data["sizes"].get(size.value)) for size in CommitSize)
        return cls(code, data["aliases"], sizes, CommitSize(data["small"]), data["limits"]["commits"])

    def size(self, lines: int) -> CommitSize:
        return next((size for size, most in self.sizes if most is None or lines <= most), CommitSize.HUGE)

    def is_small(self, size: CommitSize) -> bool:
        order = list(CommitSize)
        return order.index(size) <= order.index(self.small)

    def bounds(self) -> list[list[str | int | None]]:
        return [[size.value, most] for size, most in self.sizes]


@dataclass(frozen=True, slots=True)
class _Work:
    commit: Commit
    kind: CommitKind
    lines: dict[FileKind, int]
    added: int
    removed: int
    files: int
    size: CommitSize

    def habits(self, rules: WorkRules) -> set[Habit]:
        shown = {
            Habit.TYPED: self.kind is not CommitKind.OTHER,
            Habit.SMALL: rules.is_small(self.size),
            Habit.TESTED: FileKind.TEST in self.lines,
            Habit.WRITTEN: FileKind.DOCS in self.lines,
        }
        return {habit for habit, yes in shown.items() if yes}


def _work(commit: Commit, rules: WorkRules) -> _Work:
    mine = [change for change in commit.changes if rules.code.own(change.path)]
    lines: Counter[FileKind] = Counter()
    for change in mine:
        lines[rules.code.language(change.path)[1]] += change.added + change.removed
    added, removed = sum(change.added for change in mine), sum(change.removed for change in mine)
    return _Work(commit, kind_of(commit.title, rules.aliases), dict(lines), added, removed, len(mine), rules.size(added + removed))


def describe(commits: Sequence[Commit], signed: frozenset[str], rules: WorkRules) -> Json:
    """The counts behind the graphs. A merge is left out: its lines were counted where they were written."""
    done = [_work(commit, rules) for commit in commits if not commit.merge]
    days: defaultdict[str, Counter[CommitKind]] = defaultdict(Counter)
    moves: Counter[tuple[CommitKind, FileKind]] = Counter()
    habits: Counter[Habit] = Counter()
    for one in done:
        days[one.commit.written.date().isoformat()][one.kind] += 1
        habits.update(one.habits(rules))
        moves.update({(one.kind, kind): lines for kind, lines in one.lines.items()})
    sizes = Counter(one.size for one in done)
    return {
        "written": len(done),
        "dayKinds": [[day, {kind.value: count for kind, count in kinds.items()}] for day, kinds in sorted(days.items())],
        "moves": [[kind.value, file.value, lines] for (kind, file), lines in moves.most_common() if lines],
        "sizes": {size.value: sizes[size] for size in CommitSize if sizes[size]},
        "habits": {habit.value: habits[habit] for habit in Habit},
        "latest": [
            [
                one.commit.sha[:SHA],
                one.commit.written.isoformat(),
                one.kind.value,
                one.size.value,
                one.added,
                one.removed,
                one.files,
                one.commit.sha in signed,
            ]
            for one in done[: rules.commits]
        ],
    }


def listed(commits: Sequence[Commit], signed: frozenset[str], rules: WorkRules) -> list[Json]:
    """Every commit that is not a merge, for the reports."""
    done = (_work(commit, rules) for commit in commits if not commit.merge)
    return [
        {
            "sha": one.commit.sha[:SHA],
            "at": one.commit.written.isoformat(),
            "title": one.commit.title[:TITLE],
            "kind": one.kind.value,
            "size": one.size.value,
            "added": one.added,
            "removed": one.removed,
            "files": one.files,
            "signed": one.commit.sha in signed,
            "tested": FileKind.TEST in one.lines,
        }
        for one in done
    ]
