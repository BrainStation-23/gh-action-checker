"""One report ready to be written: its rows, and every value of it as text in the reader's language."""

from __future__ import annotations

from collections.abc import Iterator, Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Final

from app.enums import ColumnKind, ColumnTotal, Lang, Period
from app.modules.reports.columns import NUMBERS, Column, Row, Table, Value
from app.modules.reports.query import Question, values_of
from app.support.locales import numerals
from app.support.say import Say

BLANK: Final = "–"
YES: Final = "yes"
NO: Final = "no"


def _plain(value: float | None) -> str:
    return "" if value is None else f"{value:,.3f}".rstrip("0").rstrip(".")


@dataclass(frozen=True, slots=True)
class Sheet:
    table: Table
    rows: Sequence[Row]
    totals: Mapping[str, float]
    counts: Mapping[str, Sequence[tuple[str, int]]]
    question: Question
    words: Mapping[str, str]
    lang: Lang
    made: datetime

    def say(self, key: str, **values: object) -> str:
        return self.words[key].format(**values)

    def digits(self, text: str) -> str:
        return numerals(self.lang, text)

    @property
    def dates(self) -> Say:
        return Say(self.words, self.lang)

    @property
    def title(self) -> str:
        return self.say(f"rep.{self.table.name}")

    @property
    def when(self) -> str:
        return self.dates.moment(self.made.isoformat())

    @property
    def zone(self) -> str:
        """How far the clock of the file is from UTC, as "GMT+6"."""
        hours, minutes = divmod(int((self.made.utcoffset() or timedelta()).total_seconds()) // 60, 60)
        return self.digits(f"GMT{hours:+d}{f':{minutes:02}' if minutes else ''}" if hours or minutes else "GMT")

    @property
    def about(self) -> str:
        if self.question.group:
            return self.digits(self.say("rep.file.grouped", n=len(self.rows), by=self.head(self.question.group), when=f"{self.when} ({self.zone})"))
        return self.digits(self.say("rep.file.about", n=len(self.rows), all=len(self.table.rows), when=f"{self.when} ({self.zone})"))

    def head(self, key: str) -> str:
        """A column's heading; one that stands for a value, as in "result:passed", is that value."""
        column = self.table.column(key)
        if column and column.title:
            return self.dates.period(column.title) if key.partition(":")[0] in Period else column.title
        return self.say(f"rep.col.{key}")

    @property
    def heads(self) -> list[str]:
        return [self.head(column.key) for column in self.table.columns]

    def filters(self) -> Iterator[tuple[str, str]]:
        """What the rows were narrowed by, as a name and its value."""
        asked = self.question
        if asked.find:
            yield self.say("rep.search"), asked.find
        for key, picked in asked.picked.items():
            yield self.head(key), ", ".join(self.table.label(key, value) for value in sorted(picked))
        for key, refused in asked.refused.items():
            yield self.head(key), self.say("filter.but", values=", ".join(self.table.label(key, value) for value in sorted(refused)))
        for key in sorted(asked.least.keys() | asked.most.keys()):
            low, high = asked.least.get(key), asked.most.get(key)
            yield self.head(key), self.digits(f"{_plain(low)} – {_plain(high)}".strip())
        if asked.since or asked.until:
            yield self.say("rep.range"), " – ".join(self.dates.moment(end) if end else "" for end in (asked.since.removesuffix("T00:00"), asked.until.removesuffix("T23:59"))).strip()

    def text(self, column: Column, value: Value) -> str:
        if value is None or value == []:
            return BLANK
        if column.kind is ColumnKind.CHOICE:
            return ", ".join(self.table.label(column.key, one) for one in values_of(value))
        if column.kind is ColumnKind.MOMENT:
            return self.dates.moment(str(value))
        if column.kind is ColumnKind.DAY:
            return self.dates.dated(str(value))
        if column.kind is ColumnKind.PERIOD:
            return self.dates.period(str(value))
        if column.kind in NUMBERS and isinstance(value, int | float):
            return self.digits(f"{value:,.1f}".removesuffix(".0") + ("%" if column.kind is ColumnKind.PERCENT else ""))
        return str(value)

    def cells(self, row: Row) -> list[str]:
        return [self.text(column, row.get(column.key)) for column in self.table.columns]

    def total_cells(self) -> list[str]:
        """The last line: sums and averages under their columns, and its name in the first one."""
        found = [
            f"{self.say('rep.mean') + ' ' if column.total is ColumnTotal.MEAN else ''}{self.text(column, self.totals[column.key])}"
            if column.key in self.totals
            else ""
            for column in self.table.columns
        ]
        return [self.say("total"), *found[1:]] if found and not found[0] else found
