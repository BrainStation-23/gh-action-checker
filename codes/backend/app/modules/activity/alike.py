"""The same lines in two repos of a module. It finds runs of lines that say the same and never says who wrote them first."""

from __future__ import annotations

import re
from array import array
from collections import Counter
from collections.abc import Iterator, Mapping, Sequence
from dataclasses import dataclass
from itertools import combinations
from typing import Final, NamedTuple, Self

from app.contracts import Json
from app.enums import FileKind
from app.modules.activity.code import CodeRules
from app.modules.activity.git import GitCopy

ROUNDS: Final = 16
"""The runs of all repos are counted in so many goes, so that never all of them are in one table."""
SPACE: Final = re.compile(r"\s+")


@dataclass(frozen=True, slots=True)
class AlikeRules:
    run: int
    """So many lines in a row count as the same."""
    common: Json
    look: Json
    """From how many shared lines, and from what share of one repo on, a pair is worth a look."""
    pairs: int
    beside: Json
    file: int
    repo: int
    empty: re.Pattern[str]
    comment: re.Pattern[str]
    brings: re.Pattern[str]
    made: re.Pattern[str]

    @classmethod
    def read(cls, data: Json) -> Self:
        limits = data["limits"]
        texts = (re.compile(data[key]) for key in ("empty", "comment", "import", "made"))
        return cls(data["run"], data["common"], data["look"], data["pairs"], data["beside"], limits["file"], limits["repo"], *texts)

    def tells(self, line: str) -> bool:
        """Whether a line says something of its own."""
        return not (self.empty.match(line) or self.comment.match(line) or self.brings.match(line))

    def most(self, repos: int) -> int:
        """In how many repos of a module a run may be before it is a template's."""
        return max(int(self.common["least"]), round(repos * self.common["share"]))


class Line(NamedTuple):
    number: int
    said: int
    """Stands for what the line says, without its spaces. Only good while this program runs."""


class Prints(NamedTuple):
    """What is kept of one repo to compare it with others: no text, only a number for each run of lines."""

    paths: tuple[str, ...]
    sizes: tuple[int, ...]
    """How many lines of each file say something."""
    runs: array[int]
    """One number for each run, file after file."""

    @property
    def lines(self) -> int:
        return sum(self.sizes)


NOTHING: Final = Prints((), (), array("q"))


def lines_of(text: str, rules: AlikeRules) -> list[Line]:
    stripped = ((number, line.strip()) for number, line in enumerate(text.splitlines(), 1))
    return [Line(number, hash(SPACE.sub("", line))) for number, line in stripped if rules.tells(line)]


def runs_of(lines: Sequence[Line], length: int) -> list[int]:
    said = [line.said for line in lines]
    return [hash(tuple(said[spot : spot + length])) for spot in range(len(said) - length + 1)]


def _chosen(copy: GitCopy, commit: str, code: CodeRules, rules: AlikeRules) -> list[str]:
    """The files of a person's own code, up to the size one repo may have."""
    left, chosen = rules.repo, []
    for path, size in copy.files(commit):
        kind = code.language(path)[1]
        if kind not in {FileKind.CODE, FileKind.TEST} or size > min(rules.file, left) or not code.own(path) or rules.made.search(path):
            continue
        left -= size
        chosen.append(path)
    return chosen


def prints_of(copy: GitCopy, commit: str, code: CodeRules, rules: AlikeRules) -> Prints:
    paths: list[str] = []
    sizes: list[int] = []
    runs = array("q")
    for path, text in copy.texts(commit, _chosen(copy, commit, code, rules)):
        lines = lines_of(text, rules)
        if len(lines) < rules.run:
            continue
        paths.append(path)
        sizes.append(len(lines))
        runs.extend(runs_of(lines, rules.run))
    return Prints(tuple(paths), tuple(sizes), runs)


def common_runs(every: Sequence[frozenset[int]], most: int) -> set[int]:
    """The runs that are in too many repos to be a person's."""
    found: set[int] = set()
    for turn in range(ROUNDS):
        held = Counter(run for runs in every for run in runs if run % ROUNDS == turn)
        found.update(run for run, repos in held.items() if repos > most)
    return found


def files_with(prints: Prints, length: int) -> Iterator[tuple[str, array[int]]]:
    """Each file with its runs."""
    start = 0
    for path, size in zip(prints.paths, prints.sizes, strict=True):
        count = size - length + 1
        yield path, prints.runs[start : start + count]
        start += count


def _covered(prints: Prints, shared: frozenset[int], length: int) -> tuple[int, int]:
    """How many lines of a repo lie in the shared runs, and in how many files."""
    lines = files = 0
    for _, runs in files_with(prints, length):
        till = held = 0
        for spot, run in enumerate(runs):
            if run in shared:
                held += spot + length - max(spot, till)
                till = spot + length
        lines += held
        files += held > 0
    return lines, files


def _side(learner: str, prints: Prints, shared: frozenset[int], length: int) -> Json:
    lines, files = _covered(prints, shared, length)
    return {"learner": learner, "lines": lines, "of": prints.lines, "files": files, "share": round(lines / prints.lines, 4)}


def _worth(sides: Sequence[Json], look: Json) -> bool:
    return any(side["lines"] >= look["lines"] and side["share"] >= look["share"] for side in sides)


def pairs_of(repos: Mapping[str, Prints], rules: AlikeRules) -> list[Json]:
    """The pairs of a module that share anything, the largest share first."""
    every = {name: frozenset(prints.runs) for name, prints in repos.items()}
    common = common_runs(list(every.values()), rules.most(len(every)))
    own = {name: runs - common for name, runs in every.items()}
    found: list[Json] = []
    for one, other in combinations(sorted(own), 2):
        shared = own[one] & own[other]
        if shared:
            sides = [_side(name, repos[name], shared, rules.run) for name in (one, other)]
            found.append({"look": _worth(sides, rules.look), "sides": sides})
    return sorted(found, key=lambda pair: (not pair["look"], -max(side["share"] for side in pair["sides"])))[: rules.pairs]
