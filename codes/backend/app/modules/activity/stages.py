"""How far the work with a method is, by its own state files, and the boxes ticked in its plans."""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from collections.abc import Collection, Iterator, Mapping, Sequence
from dataclasses import dataclass
from typing import Final, Self

from app.contracts import Json
from app.enums import StagePhase, StageState
from app.modules.activity.logs import DAY, pattern

BOX: Final = re.compile(r"^(\s*)[-*+]\s+\[(.)\]\s+(.*)$")
BOX_WORDS: Final = r"[-*+] \[.\]"
NAME_ENDS: Final = re.compile(r"\s+[—–-]\s+|\s*\(|\s*:\s*$")
MARKUP: Final = re.compile(r"[*`_]{1,3}")
PHASE_FIRST: Final = re.compile(r"^(\w+)\s*[—–:-]\s*(\S.*)$")
MOST_STAGES: Final = 60


@dataclass(frozen=True, slots=True)
class Stage:
    name: str
    state: StageState
    phase: StagePhase
    day: str


@dataclass(frozen=True, slots=True)
class StageRules:
    files: re.Pattern[str]
    most: int
    marks: dict[str, StageState]
    words: tuple[tuple[StageState, re.Pattern[str]], ...]
    phases: tuple[tuple[StagePhase, re.Pattern[str]], ...]
    stage: re.Pattern[str]
    status: re.Pattern[str]
    short: frozenset[str]
    plans: re.Pattern[str]
    most_plans: int

    @classmethod
    def read(cls, data: Json) -> Self:
        rules, plans = data["stages"], data["plans"]
        return cls(
            re.compile(rules["files"]),
            rules["most"],
            {mark: StageState(state) for mark, state in rules["marks"].items()},
            tuple((StageState(state), pattern(text)) for state, text in rules["words"].items()),
            tuple((StagePhase(phase), pattern(text)) for phase, text in rules["phases"].items()),
            pattern(rules["table"]["stage"]),
            pattern(rules["table"]["status"]),
            frozenset(rules["short"]),
            re.compile(plans["files"]),
            plans["most"],
        )

    def phase(self, text: str) -> StagePhase | None:
        return next((phase for phase, words in self.phases if words.search(text)), None)

    def state(self, text: str, otherwise: StageState) -> StageState:
        """The word that comes first counts: what follows it is about a part of the stage."""
        found = [(words.start(), state) for state, look in self.words if (words := look.search(text))]
        return min(found)[1] if found else otherwise

    def spoken(self, name: str) -> str:
        """The id of a stage as words: nfr-design is "NFR design"."""
        if " " in name:
            return name
        words = " ".join(word.upper() if word in self.short else word for word in name.split("-"))
        return words[:1].upper() + words[1:]


def _name(text: str) -> str:
    return NAME_ENDS.split(MARKUP.sub("", text).strip(), maxsplit=1)[0].strip()


def _boxed(text: str, rules: StageRules) -> Iterator[Stage]:
    """The rows with a box at the first level: a row below one is a gate or a step of it, not a stage."""
    phase = StagePhase.OTHER
    for line in text.splitlines():
        if line.startswith("#"):
            phase = rules.phase(line) or phase
            continue
        found = BOX.match(line)
        if not found or found.group(1):
            continue
        said = found.group(3)
        marked = rules.marks.get(found.group(2).lower(), StageState.OPEN)
        state = rules.state(said, marked)
        if marked is StageState.DONE or state is StageState.DONE:
            state = StageState.SKIPPED if state is StageState.SKIPPED else marked
        day = DAY.search(said) if state is StageState.DONE else None
        yield Stage(_name(said), state, phase, day.group() if day else "")


def _in_table(text: str, rules: StageRules) -> Iterator[Stage]:
    head: tuple[int, int] | None = None
    inside = False
    for line in text.splitlines():
        if not line.lstrip().startswith("|"):
            inside = False
            continue
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if not inside:
            inside, head = True, _head(cells, rules)
            continue
        if head and max(head) < len(cells) and not set(cells[0]) <= set(":- "):
            yield _stage_of(cells[head[0]], cells[head[1]], rules)


def _head(cells: Sequence[str], rules: StageRules) -> tuple[int, int] | None:
    stage = next((at for at, cell in enumerate(cells) if rules.stage.search(cell)), None)
    status = next((at for at, cell in enumerate(cells) if rules.status.search(cell)), None)
    return None if stage is None or status is None or stage == status else (stage, status)


def _stage_of(stage: str, status: str, rules: StageRules) -> Stage:
    """A table names the phase before the stage, "Inception — Personas", or has a row for the whole phase."""
    plain = MARKUP.sub("", stage).strip()
    split = PHASE_FIRST.match(plain)
    phase = rules.phase(split.group(1)) if split else None
    state = rules.state(MARKUP.sub("", status), StageState.OPEN)
    return Stage(split.group(2) if split and phase else plain, state, phase or rules.phase(plain) or StagePhase.OTHER, "")


def _road(text: str, rules: StageRules) -> list[Stage]:
    """Boxes say more than a table, so a table only adds the phases that have no box yet."""
    boxed, listed = list(_boxed(text, rules)), list(_in_table(text, rules))
    phases = {one.phase for one in boxed} | {StagePhase.OTHER}
    return (boxed + [one for one in listed if one.phase not in phases] if boxed else listed)[:MOST_STAGES]


def read_stages(texts: Mapping[str, str], rules: StageRules) -> list[Json]:
    """One road per state file, the one that got furthest first."""
    roads: list[Json] = []
    for path, text in texts.items():
        stages = _road(text, rules)
        if stages:
            states = Counter(one.state for one in stages)
            row = [[rules.spoken(one.name), one.state.value, one.phase.value, one.day] for one in stages]
            roads.append({"path": path, "done": states[StageState.DONE], "of": len(stages) - states[StageState.SKIPPED], "list": row})
    return sorted(roads, key=lambda road: (-road["done"], road["path"]))[: rules.most]


def count_boxes(lines: Sequence[tuple[str, int, str]], files: Collection[str], rules: StageRules) -> Json:
    """The boxes of the plans, ticked and all, and the plans with the most still open first."""
    ticked: defaultdict[str, list[int]] = defaultdict(lambda: [0, 0])
    for path, _, line in lines:
        found = BOX.match(line)
        if found and path in files and rules.plans.search(path) and not rules.files.search(path):
            ticked[path][0] += found.group(2).lower() == "x"
            ticked[path][1] += 1
    ranked = sorted(ticked.items(), key=lambda pair: (pair[1][0] - pair[1][1], -pair[1][1], pair[0]))
    return {
        "files": len(ticked),
        "done": sum(done for done, _ in ticked.values()),
        "of": sum(all_ for _, all_ in ticked.values()),
        "list": [[path, done, all_] for path, (done, all_) in ranked[: rules.most_plans]],
    }
