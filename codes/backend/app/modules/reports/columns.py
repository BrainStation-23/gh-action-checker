"""What a report is made of: its columns, and rows that are plain values under the columns' keys."""

from __future__ import annotations

from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass, field
from typing import Final

from app.contracts import Json
from app.enums import ColumnKind, ColumnTotal, Lang, ReportName

type Value = str | int | float | list[str] | None
type Row = dict[str, Value]
type Labels = dict[str, str]

NUMBERS: Final = frozenset({ColumnKind.NUMBER, ColumnKind.PERCENT})
TIMES: Final = frozenset({ColumnKind.DAY, ColumnKind.MOMENT})


@dataclass(frozen=True, slots=True)
class Column:
    key: str
    kind: ColumnKind
    total: ColumnTotal = ColumnTotal.NONE
    shown: bool = True
    facet: bool = True
    """A choice that can be filtered on. False where nearly every row has its own."""
    wide: bool = False
    """Takes the room the others leave in a file."""
    title: str = ""
    """Its heading when no word is kept for it: a value of another column."""
    exact: str = ""
    """Where a row keeps the value before it was rounded. An average is made from that one."""
    once: bool = False
    """A number of the whole repo. Two projects in one repo have it together, and a total counts it once."""


@dataclass(frozen=True, slots=True)
class Facts:
    """Everything the reports are made of, read at one moment."""

    modules: list[Json]
    repos: Mapping[str, Json]
    commits: Mapping[str, list[Json]]
    tools: Mapping[str, Json]
    built: Mapping[str, list[Json]]
    """What each learner's repo is built with."""
    techs: Mapping[str, Json]
    """The name and logo of everything a repo was checked as or is built with."""
    languages: Mapping[str, Json]
    news: Mapping[str, Json]
    """What the code host says of each learner's repo."""
    runs: Mapping[str, list[Json]]
    """By learner; the checker's own under an empty name."""
    checker: str
    """The checker's own repo."""
    pictures: Json
    """The icons of site.yml."""
    words: Mapping[str, str]
    lang: Lang = Lang.EN
    makers: Mapping[str, Json] = field(default_factory=dict)
    """Who makes the models."""
    instructions: tuple[str, ...] = ()
    """The checks whose parts are instructions a learner was given."""


@dataclass(slots=True)
class Table:
    """The rows of one report in one language, with the text of every choice."""

    name: ReportName
    columns: tuple[Column, ...]
    rows: list[Row]
    labels: dict[str, Labels] = field(default_factory=dict)
    icons: dict[str, Labels] = field(default_factory=dict)
    tones: dict[str, Labels] = field(default_factory=dict)

    def column(self, key: str) -> Column | None:
        return next((column for column in self.columns if column.key == key), None)

    @property
    def when(self) -> Column | None:
        """The time a row is filed under: the first column that holds one."""
        return next((column for column in self.columns if column.kind in TIMES), None)

    @property
    def repos(self) -> Labels:
        """The repo behind each learner of the rows, for their picture."""
        return {str(row["learner"]): str(row["repo"]) for row in self.rows if row.get("learner") and row.get("repo")}

    def label(self, key: str, value: str) -> str:
        return self.labels.get(key, {}).get(value, value)


@dataclass(frozen=True, slots=True)
class Report:
    columns: tuple[Column, ...]
    rows: Callable[[Facts], Iterable[Row]]
    labels: Callable[[Facts], dict[str, Labels]]
    sort: str
    """The order before anyone picks one: a column's key, with - for the largest first."""


def choice(key: str, *, shown: bool = True, facet: bool = True) -> Column:
    return Column(key, ColumnKind.CHOICE, shown=shown, facet=facet)


def number(key: str, *, shown: bool = True, total: ColumnTotal = ColumnTotal.SUM, once: bool = False) -> Column:
    return Column(key, ColumnKind.NUMBER, total, shown, once=once)


def percent(key: str, *, shown: bool = True, exact: str = "") -> Column:
    return Column(key, ColumnKind.PERCENT, ColumnTotal.MEAN, shown, exact=exact)


def text(key: str, *, shown: bool = True, wide: bool = False) -> Column:
    return Column(key, ColumnKind.TEXT, shown=shown, wide=wide)
