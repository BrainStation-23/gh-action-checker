"""Commits as git tells them, and what they add up to."""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, field
from datetime import datetime
from typing import Final

from app.contracts import Json
from app.enums import CommitKind
from app.modules.activity.git import GitCopy

RECORD: Final = "\x1e"
CELL: Final = "\x1f"
FORMAT: Final = RECORD + CELL.join(("%H", "%P", "%an", "%aI", "%cI", "%B")) + CELL
KIND: Final = re.compile(r"([A-Za-z]+)(\([^)]*\))?!?:")
RENAMED: Final = re.compile(r"\{(.*?) => (.*?)\}")


@dataclass(frozen=True, slots=True)
class Change:
    path: str
    added: int
    removed: int
    before: str = ""
    """What a file that was moved was called until then."""


@dataclass(frozen=True, slots=True)
class Commit:
    sha: str
    parents: int
    author: str
    written: datetime
    made: datetime
    """When it was put into the branch, which a rebase changes: a lock date goes by this one, as the check run does."""
    message: str
    changes: tuple[Change, ...] = field(default=())

    @property
    def title(self) -> str:
        return self.message.partition("\n")[0]

    @property
    def merge(self) -> bool:
        return self.parents > 1


def new_path(path: str) -> str:
    """The path after a rename: "a/{b => c}/d" and "b => c" both name what the file is called now."""
    if "{" in path:
        return RENAMED.sub(r"\2", path).replace("//", "/")
    return path.rpartition(" => ")[2]


def old_path(path: str) -> str:
    """The path before a rename; empty when there was none."""
    if " => " not in path:
        return ""
    return RENAMED.sub(r"\1", path).replace("//", "/") if "{" in path else path.partition(" => ")[0]


def _change(row: str) -> Change | None:
    added, _, rest = row.partition("\t")
    removed, _, path = rest.partition("\t")
    if not path:
        return None
    lines = (int(added) if added.isdigit() else 0, int(removed) if removed.isdigit() else 0)
    return Change(new_path(path), *lines, old_path(path))


def _commit(record: str) -> Commit:
    sha, parents, author, written, made, message, stats = record.split(CELL, 6)
    changes = tuple(change for row in stats.splitlines() if (change := _change(row)))
    dates = (datetime.fromisoformat(written), datetime.fromisoformat(made))
    return Commit(sha, len(parents.split()), author.strip(), *dates, message.strip(), changes)


def read_commits(copy: GitCopy) -> list[Commit]:
    """Every commit of the branches that are counted, the newest first."""
    if not copy.heads():
        return []
    text = copy.log("--numstat", "-M", "--no-textconv", "--no-ext-diff", f"--format={FORMAT}")
    return [_commit(record) for record in text.split(RECORD) if record.count(CELL) >= 6]


def in_time(commits: list[Commit], until: str) -> list[Commit]:
    """The commits made up to the lock date, or all of them when there is none."""
    if not until:
        return commits
    last = datetime.fromisoformat(until)
    return [commit for commit in commits if commit.made <= last]


def kind_of(title: str, aliases: dict[str, str]) -> CommitKind:
    found = KIND.match(title)
    word = found.group(1).lower() if found else ""
    word = aliases.get(word, word)
    return CommitKind(word) if word in CommitKind else CommitKind.OTHER


@dataclass(slots=True)
class _Tally:
    commits: int = 0
    added: int = 0
    removed: int = 0
    signed: int = 0
    last: str = ""

    def count(self, commit: Commit, lines: tuple[int, int], signed: bool) -> None:
        self.commits += 1
        self.added += lines[0]
        self.removed += lines[1]
        self.signed += signed
        self.last = max(self.last, commit.written.date().isoformat())


type Own = Callable[[str], bool]


def _lines(commit: Commit, own: Own) -> tuple[int, int]:
    mine = [change for change in commit.changes if own(change.path)]
    return sum(change.added for change in mine), sum(change.removed for change in mine)


def _streak(days: Iterable[str]) -> int:
    best = run = last = 0
    for number in sorted(datetime.fromisoformat(day).toordinal() for day in days):
        run = run + 1 if number == last + 1 else 1
        best, last = max(best, run), number
    return best


@dataclass(frozen=True, slots=True)
class HistoryRules:
    own: Own
    aliases: dict[str, str]
    people: int
    files: int


def summarise(commits: Sequence[Commit], signed: frozenset[str], rules: HistoryRules) -> Json:
    days: defaultdict[str, _Tally] = defaultdict(_Tally)
    people: defaultdict[str, _Tally] = defaultdict(_Tally)
    names: dict[str, str] = {}
    hours = [0] * 168
    kinds: Counter[CommitKind] = Counter()
    touched: Counter[str] = Counter()
    for commit in commits:
        lines = _lines(commit, rules.own)
        by_ai = commit.sha in signed
        days[commit.written.date().isoformat()].count(commit, lines, by_ai)
        person = commit.author.casefold()
        names.setdefault(person, commit.author)
        people[person].count(commit, lines, by_ai)
        hours[commit.written.weekday() * 24 + commit.written.hour] += 1
        if not commit.merge:
            kinds[kind_of(commit.title, rules.aliases)] += 1
        touched.update(sorted({change.path for change in commit.changes if rules.own(change.path)}))
    ranked = sorted(people.items(), key=lambda pair: -pair[1].commits)
    return {
        "commits": len(commits),
        "merges": sum(commit.merge for commit in commits),
        "added": sum(day.added for day in days.values()),
        "removed": sum(day.removed for day in days.values()),
        "signed": sum(day.signed for day in days.values()),
        "streak": _streak(days),
        "days": [[day, one.commits, one.added, one.removed, one.signed] for day, one in sorted(days.items())],
        "hours": hours,
        "kinds": {kind.value: kinds[kind] for kind in CommitKind if kinds[kind]},
        "peopleCount": len(people),
        "people": [
            {"name": names[key], "commits": one.commits, "added": one.added, "removed": one.removed, "last": one.last}
            for key, one in ranked[: rules.people]
        ],
        "touched": [[path, count] for path, count in touched.most_common(rules.files) if count > 1],
        "last": commits[0].written.isoformat() if commits else "",
    }
