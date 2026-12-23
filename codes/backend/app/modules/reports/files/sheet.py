"""One report ready to be written: its rows, and every value of it as text in the reader's language."""

from __future__ import annotations

from collections.abc import Iterator, Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Final

from app.enums import ColumnKind, ColumnTotal, Lang
from app.modules.reports.columns import NUMBERS, Column, Row, Table, Value
from app.modules.reports.query import Question, values_of
from app.support.answers import numerals

BLANK: Final = "–"
YES: Final = "yes"
NO: Final = "no"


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
    def title(self) -> str:
        return self.say(f"rep.{self.table.name}")

    @property
    def when(self) -> str:
        return self.digits(f"{self.made:%Y-%m-%d %H:%M %Z}")

    @property
    def about(self) -> str:
        if self.question.group:
            return self.digits(self.say("rep.file.grouped", n=len(self.rows), by=self.head(self.question.group), when=self.when))
        return self.digits(self.say("rep.file.about", n=len(self.rows), all=len(self.table.rows), when=self.when))

    def head(self, key: str) -> str:
        """A column's heading; one that stands for a value, as in "result:passed", is that value."""
        column = self.table.column(key)
        return column.title if column and column.title else self.say(f"rep.col.{key}")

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
        for key in sorted(asked.least.keys() | asked.most.keys()):
            low, high = asked.least.get(key), asked.most.get(key)
            yield self.head(key), self.digits(f"{'' if low is None else f'{low:g}'} – {'' if high is None else f'{high:g}'}".strip())
        if asked.since or asked.until:
            yield self.say("rep.range"), self.digits(f"{asked.since} – {asked.until}".replace("T", " ").strip())

    def text(self, column: Column, value: Value) -> str:
        if value is None or value == []:
            return BLANK
        if column.kind is ColumnKind.CHOICE:
            return ", ".join(self.table.label(column.key, one) for one in values_of(value))
        if column.kind is ColumnKind.MOMENT:
            return self.digits(str(value)[:16].replace("T", " "))
        if column.kind in NUMBERS and isinstance(value, int | float):
            return self.digits(f"{value:,.1f}".removesuffix(".0") + ("%" if column.kind is ColumnKind.PERCENT else ""))
        return self.digits(str(value)) if column.kind is ColumnKind.DAY else str(value)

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
