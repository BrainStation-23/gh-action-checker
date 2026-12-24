"""What a drawn report is made of: a lead, then its parts. A part is one picture and one line that says what it shows."""

from __future__ import annotations

from dataclasses import dataclass, fields, is_dataclass
from typing import Any, Final

from app.enums import DigestName, Picture, Veil


@dataclass(frozen=True, slots=True)
class Mark:
    """One thing in a picture: a person, an item, a project, a day, a tool."""

    key: str
    name: str
    text: str = ""
    """Its number, written out."""
    value: float | None = None
    """How much: a share from 0 to 1, or a count where the picture has a scale of its own."""
    start: float = 0
    """Where it begins, for one that goes on from another."""
    note: str = ""
    icon: str = ""
    hue: str = ""
    """A colour of styles/tokens.css by its name. Without one a mark is as warm as its heat."""
    heat: float = 0
    """From 0, a cool sky, to 1, a warm dawn."""
    repo: str = ""
    """The repo of a person, for the picture."""
    href: str = ""
    parts: tuple[Mark, ...] = ()
    counts: Veil | None = None
    """What its number counts, when a reader can hide that."""


@dataclass(frozen=True, slots=True)
class Part:
    key: str
    picture: Picture
    icon: str
    title: str
    says: str
    marks: tuple[Mark, ...]
    axes: tuple[Mark, ...] = ()
    """What the marks are laid out against: the bands of a scale, the columns of a grid, the colours of a chart."""
    counts: Veil | None = None
    """The same of all its numbers."""


@dataclass(frozen=True, slots=True)
class Digest:
    name: DigestName
    key: str
    """The group's or the person's."""
    title: str
    about: str
    says: str
    more: str
    checked: str
    score: Mark | None = None
    """All marks as one share. None while nobody was checked."""
    repo: str = ""
    parts: tuple[Part, ...] = ()
    left: tuple[str, ...] = ()
    """What is not in the report, and why."""


def plain(value: object) -> Any:
    """The same as dictionaries and lists, without what was left at its default."""
    if is_dataclass(value) and not isinstance(value, type):
        held = ((field.name, getattr(value, field.name), field.default) for field in fields(value))
        return {name: plain(one) for name, one, usual in held if one != usual}
    return [plain(one) for one in value] if isinstance(value, tuple) else value


HALVES: Final = frozenset({Picture.DIALS, Picture.COLUMNS, Picture.TILES, Picture.HOLDERS})
FEW: Final = 14
"""Columns of a chart that still fit on half a page."""


def is_half(part: Part) -> bool:
    """Whether a part needs only half the width, so two of them stand beside each other."""
    return part.picture in HALVES and (part.picture is not Picture.COLUMNS or len(part.marks) <= FEW)
