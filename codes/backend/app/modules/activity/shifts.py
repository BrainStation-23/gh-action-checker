"""What moved between two checks of a learner, and what is known to have changed meanwhile."""

from __future__ import annotations

from collections.abc import Callable, Iterator, Mapping, Sequence
from dataclasses import dataclass
from typing import Final

from app.contracts import Json
from app.enums import ShiftCause, Status

PLACE: Final = ("repo", "branch", "folder")
KEPT: Final = ("commit", *PLACE, "percent", "earned", "total")
NOTHING: Final[Json] = {"status": Status.MISSING.value, "earned": 0, "marks": 0, "detail": ""}


@dataclass(frozen=True, slots=True)
class Version:
    """The results of a module as one check left them. `commit` is where they were saved; empty: only in the files here."""

    commit: str
    moment: str
    run: str
    rules: Json
    """The marks of each item, and how a part of one is counted."""
    titles: Mapping[str, str]
    learners: Mapping[str, Json]


@dataclass(frozen=True, slots=True)
class Shift:
    """One learner's marks before and after a check."""

    learner: str
    version: Version
    before: Json | None
    after: Json
    causes: Sequence[ShiftCause]
    checker: Sequence[Json]
    """What was changed in the checker meanwhile."""
    items: Sequence[Json]


@dataclass(frozen=True, slots=True)
class Meanwhile:
    """What changed between two checks of a learner, apart from what the results themselves say."""

    checker: Sequence[Json]
    """The commits that changed the checker."""
    is_other_entry: Callable[[], bool]
    """Whether their entry or a setting of theirs is another one. Asked only when nothing else explains the marks."""


type Between = Callable[[str, Version, Version], Meanwhile]


def version_of(data: Json, commit: str) -> Version:
    """Raises when it is no such file."""
    scoring = data.get("scoring", {})
    items = [item for item in scoring.get("items", []) if "key" in item]
    return Version(
        commit,
        str(data.get("updated", "")),
        str(data.get("run", "")),
        {"marks": {item["key"]: item.get("marks", 0) for item in items}, "partial": scoring.get("partial", "")},
        {item["key"]: item.get("title", item["key"]) for item in items},
        {row["id"]: _slim(row) for row in data["learners"]},
    )


def _slim(row: Json) -> Json:
    marks = {mark["key"]: {**NOTHING, **{key: mark[key] for key in NOTHING if key in mark}} for mark in row["marks"]}
    return {**{key: row.get(key, "") for key in KEPT}, "percent": row.get("percent") or 0, "marks": marks}


def _points(row: Json, mark: Json) -> float:
    """An item's share of the whole, in percent: the total was not the same in every check."""
    return float(mark["earned"]) / float(row["total"]) * 100 if row["total"] else 0.0


def items_of(before: Json, after: Json, titles: Mapping[str, str]) -> list[Json]:
    """The items that moved, those that moved the most first."""
    found = []
    for key in {**after["marks"], **before["marks"]}:
        was, now = before["marks"].get(key, NOTHING), after["marks"].get(key, NOTHING)
        points = round(_points(after, now) - _points(before, was), 1)
        if points or was["status"] != now["status"]:
            sides = {name: [was[name], now[name]] for name in NOTHING}
            found.append({"key": key, "title": titles.get(key, key), "points": points, **sides})
    return sorted(found, key=lambda item: -abs(item["points"]))


def _causes(before: tuple[Version, Json], after: tuple[Version, Json], meanwhile: Meanwhile) -> Iterator[ShiftCause]:
    (was, old), (now, new) = before, after
    if any(old[key] != new[key] for key in PLACE):
        yield ShiftCause.PLACE
    elif old["commit"] != new["commit"]:
        yield ShiftCause.PUSH
    if was.rules != now.rules:
        yield ShiftCause.MARKING
    if meanwhile.checker:
        yield ShiftCause.CHECKER


def _unexplained(version: Version, meanwhile: Meanwhile) -> tuple[ShiftCause, ...]:
    """Results that are only in the files here have no place in the history yet, so nothing says that nothing changed. An
    entry also reads as another one when the checker writes it down differently, so it counts only when it is all there is."""
    if not version.commit:
        return ()
    return (ShiftCause.PLACE,) if meanwhile.is_other_entry() else (ShiftCause.AGAIN,)


def shifts_of(versions: Sequence[Version], between: Between) -> list[Shift]:
    """Every change of anyone's marks, the oldest first. Who is missing from a check is compared with their last one."""
    last: dict[str, tuple[Version, Json]] = {}
    found = []
    for version in versions:
        for learner, row in version.learners.items():
            before = last.get(learner)
            last[learner] = version, row
            if before is None:
                found.append(Shift(learner, version, None, row, (ShiftCause.FIRST,), (), ()))
                continue
            items = items_of(before[1], row, {**before[0].titles, **version.titles})
            if not items and before[1]["percent"] == row["percent"]:
                continue
            meanwhile = between(learner, before[0], version)
            causes = tuple(_causes(before, (version, row), meanwhile))
            found.append(Shift(learner, version, before[1], row, causes or _unexplained(version, meanwhile), meanwhile.checker, items))
    return found
