"""A document as a list of blocks, and the tables of its workbook. Every kind of file is written from these."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal

type Cell = str | float | None

type Look = Literal["meta", "h1", "h3", "p", "code"]


@dataclass(frozen=True, slots=True)
class Text:
    look: Look
    text: str


@dataclass(frozen=True, slots=True)
class Item:
    """A line of a list, with a quieter one under it."""

    label: str
    text: str
    note: str = ""


@dataclass(frozen=True, slots=True)
class Grid:
    head: Sequence[str]
    rows: Sequence[Sequence[str]]
    widths: Sequence[float] = ()
    """How the columns share the width; evenly without it."""
    tinted: int = -1
    """The column whose values say good or bad."""
    hues: Sequence[str] = ()
    barred: int = -1
    """The column with a bar under its number."""
    shares: Sequence[float] = ()
    """How full the bar of each row is, from 0 to 1."""


@dataclass(frozen=True, slots=True)
class Split:
    """What follows starts on a new page."""


type Block = Text | Item | Grid | Split


@dataclass(frozen=True, slots=True)
class Tab:
    """A sheet of the workbook."""

    name: str
    head: Sequence[str]
    rows: Sequence[Sequence[Cell]]
    widths: Sequence[int]
    """In letters."""


@dataclass(frozen=True, slots=True)
class Document:
    name: str
    """What the file is called, without its date and its end."""
    title: str
    blocks: Sequence[Block]
    tabs: Sequence[Tab]
