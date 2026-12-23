"""A part of a drawn report as a table, for the files that hold no pictures."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Final

from app.enums import Picture
from app.modules.reports.digests.model import Digest, Mark, Part
from app.modules.reports.digests.say import Say

type Cell = str | float | None


@dataclass(frozen=True, slots=True)
class Laid:
    key: str
    title: str
    says: str
    heads: tuple[str, ...]
    rows: tuple[tuple[Cell, ...], ...]
    shares: tuple[int, ...] = ()
    """The columns that hold a percent, for a bar."""


def _percent(share: float | None) -> float | None:
    return None if share is None else round(share * 100, 1)


def _marks(say: Say, part: Part) -> Laid:
    heads = tuple(say(f"dig.col.{key}") for key in ("name", "figure", "share", "note"))
    rows = tuple((mark.name, mark.text, _percent(mark.value), mark.note) for mark in part.marks)
    return Laid(part.key, part.title, part.says, heads, rows, (2,))


def _stairs(say: Say, part: Part) -> Laid:
    heads = tuple(say(f"dig.col.{key}") for key in ("name", "figure", "from", "to", "note"))
    rows = tuple((mark.name, mark.text, _percent(mark.start), _percent(mark.value), mark.note) for mark in part.marks)
    return Laid(part.key, part.title, part.says, heads, rows, (3,))


def _grid(say: Say, part: Part) -> Laid:
    heads = (say("dig.col.name"), *(axis.name for axis in part.axes), say("rep.col.total"))
    rows = tuple((row.name, *(_rounded(cell.value) for cell in row.parts), row.text) for row in part.marks)
    return Laid(part.key, part.title, part.says, heads, rows)


def _columns(say: Say, part: Part) -> Laid:
    heads = (say("rep.col.day"), *(axis.name for axis in part.axes), say("rep.col.total"))

    def counts(day: Mark) -> tuple[Cell, ...]:
        held = {one.key: one.value for one in day.parts}
        return (day.key, *(held.get(axis.key, 0) for axis in part.axes), day.value)

    return Laid(part.key, part.title, part.says, heads, tuple(counts(day) for day in part.marks))


def _holders(say: Say, part: Part) -> Laid:
    heads = (say("dig.col.name"), say("dig.col.figure"), say("dig.col.share"), say("learners"))
    rows = tuple((ring.name, ring.text, _percent(ring.value), ", ".join(one.name for one in ring.parts if one.value)) for ring in part.marks)
    return Laid(part.key, part.title, part.says, heads, rows, (2,))


def _fixes(say: Say, part: Part) -> Laid:
    heads = (say("dig.col.name"), say("dig.col.figure"), say("dig.col.share"), say("dig.fix.back"), say("rep.col.detail"))
    rows = tuple((mark.name, mark.text, _percent(mark.value), mark.note, "; ".join(": ".join(filter(None, (one.name, one.text))) for one in mark.parts)) for mark in part.marks)
    return Laid(part.key, part.title, part.says, heads, rows, (2,))


LAID: Final[Mapping[Picture, Callable[[Say, Part], Laid]]] = {
    Picture.STEPS: _stairs,
    Picture.STAIRS: _stairs,
    Picture.GRID: _grid,
    Picture.COLUMNS: _columns,
    Picture.HOLDERS: _holders,
    Picture.FIXES: _fixes,
}


def _rounded(value: float | None) -> float | None:
    return None if value is None else round(value, 1)


def tables(say: Say, digest: Digest) -> list[Laid]:
    """What the report says at its top, then every part."""
    told = (digest.title, digest.about, digest.says, digest.more, *digest.left, digest.checked)
    first = Laid("report", say(f"dig.{digest.name}"), digest.says, (say(f"dig.{digest.name}"),), tuple((text,) for text in told if text))
    return [first, *(LAID.get(part.picture, _marks)(say, part) for part in digest.parts)]
