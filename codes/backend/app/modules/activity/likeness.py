"""Keeps which repos of a module hold the same lines, and lays two of them side by side."""

from __future__ import annotations

import threading
from collections import defaultdict
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Final, NamedTuple

from app.contracts import Json, RepoRef
from app.enums import RepoState
from app.modules.activity.alike import NOTHING, AlikeRules, Line, Prints, common_runs, files_with, lines_of, pairs_of, runs_of
from app.modules.activity.git import GitCopy

PRINTS: Final = "prints"
"""Where a repo's counts keep them."""


class Block(NamedTuple):
    """A stretch of lines two files share: where it starts in each, and how many runs it has."""

    one: int
    other: int
    runs: int


@dataclass(frozen=True, slots=True)
class Text:
    """A file as it is compared."""

    path: str
    raw: list[str]
    lines: list[Line]
    runs: list[int]

    def between(self, first: int, last: int, most: int) -> tuple[int, list[str]]:
        """The number of the first line, and the lines as they stand in the file."""
        starts, ends = self.lines[first].number, self.lines[last].number
        return starts, self.raw[starts - 1 : min(ends, starts - 1 + most)]


class Side(NamedTuple):
    copy: GitCopy
    commit: str


class Likeness:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._found: dict[str, Json] = {}
        self._mark: tuple[object, ...] = ()

    def compare(self, repos: Sequence[RepoRef], found: Mapping[str, Json], rules: AlikeRules, revision: int) -> None:
        """Compares the repos of each module again, when something about them is new."""
        mark = (revision, tuple(ref.learner for ref in repos))
        if mark == self._mark:
            return
        modules: defaultdict[str, dict[str, Json]] = defaultdict(dict)
        for ref in repos:
            modules[ref.module][ref.learner] = found.get(ref.learner, {})
        done = {key: _module(held, rules) for key, held in modules.items()}
        with self._lock:
            self._found, self._mark = done, mark

    def report(self) -> Json:
        with self._lock:
            state = RepoState.READY if self._mark else RepoState.WAITING
            return {"state": state.value, "modules": self._found}


def _module(held: Mapping[str, Json], rules: AlikeRules) -> Json:
    read = {learner: one[PRINTS] for learner, one in held.items() if one.get(PRINTS, NOTHING).lines}
    count = len(read)
    return {
        "repos": count,
        "pairs": pairs_of(read, rules),
        "compared": count * (count - 1) // 2,
        "missing": [learner for learner in held if learner not in read],
        "run": rules.run,
        "look": rules.look,
    }


def _shared(one: Prints, other: Prints, every: Sequence[Prints], rules: AlikeRules) -> frozenset[int]:
    common = common_runs([frozenset(prints.runs) for prints in every], rules.most(len(every)))
    return (frozenset(one.runs) & frozenset(other.runs)) - common


def _texts(side: Side, prints: Prints, shared: frozenset[int], rules: AlikeRules) -> list[Text]:
    """The files of one repo that hold any of the shared lines."""
    wanted = [path for path, runs in files_with(prints, rules.run) if not shared.isdisjoint(runs)]
    made = []
    for path, text in side.copy.texts(side.commit, wanted):
        lines = lines_of(text, rules)
        made.append(Text(path, text.splitlines(), lines, runs_of(lines, rules.run)))
    return made


def _length(one: Text, other: Text, starts: tuple[int, int], shared: frozenset[int]) -> int:
    """How many runs in a row are the same from here on."""
    first, second = starts
    count = 0
    while (
        first + count < len(one.runs)
        and second + count < len(other.runs)
        and one.runs[first + count] == other.runs[second + count]
        and one.runs[first + count] in shared
    ):
        count += 1
    return count


def _blocks(one: Text, other: Text, shared: frozenset[int], length: int) -> list[Block]:
    places: defaultdict[int, list[int]] = defaultdict(list)
    for spot, run in enumerate(other.runs):
        places[run].append(spot)
    found, spot = [], 0
    while spot < len(one.runs):
        run = one.runs[spot]
        starts = places.get(run, []) if run in shared else []
        if not starts:
            spot += 1
            continue
        count, place = max((_length(one, other, (spot, start), shared), -start) for start in starts)
        found.append(Block(spot, -place, count))
        spot += count + length - 1
    return found


def _drawn(pair: tuple[Text, Text], block: Block, rules: AlikeRules) -> Json:
    last, most = block.runs + rules.run - 2, rules.beside["lines"]
    sides = [text.between(first, first + last, most) for text, first in zip(pair, (block.one, block.other), strict=True)]
    return {"lines": last + 1, "at": [first for first, _ in sides], "text": [lines for _, lines in sides]}


def beside(sides: tuple[Side, Side], prints: tuple[Prints, Prints], every: Sequence[Prints], rules: AlikeRules) -> Json:
    """The files of two repos that hold the same lines, those with the most first."""
    shared = _shared(*prints, every, rules)
    ones, others = (_texts(side, own, shared, rules) for side, own in zip(sides, prints, strict=True))
    found = []
    for one in ones:
        for other in others:
            blocks = _blocks(one, other, shared, rules.run)
            if blocks:
                found.append((sum(block.runs + rules.run - 1 for block in blocks), one, other, blocks))
    found.sort(key=lambda file: (-file[0], file[1].path, file[2].path))
    most = rules.beside
    return {
        "more": max(0, len(found) - most["files"]),
        "files": [
            {
                "lines": lines,
                "paths": [one.path, other.path],
                "since": [side.copy.added(side.commit, text.path) for side, text in zip(sides, (one, other), strict=True)],
                "more": max(0, len(blocks) - most["blocks"]),
                "blocks": [_drawn((one, other), block, rules) for block in blocks[: most["blocks"]]],
            }
            for lines, one, other, blocks in found[: most["files"]]
        ],
    }
