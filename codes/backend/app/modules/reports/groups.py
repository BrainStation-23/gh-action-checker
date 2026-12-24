"""Rows added up by one choice, or by one choice against another: any report turned into any combination of its columns."""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import Callable, Sequence
from dataclasses import dataclass, replace
from datetime import date
from typing import Final

from app.contracts import Json
from app.enums import ColumnKind, ColumnTotal, Period
from app.modules.reports.columns import NUMBERS, Column, Row, Table, number
from app.modules.reports.query import REST, ROWS, TOTAL, Question, totals, values_of

MOST_SPLITS: Final = 12
"""The values that get a column of their own; the rest share one."""

type KeyOf = Callable[[Row], list[str]]


def _week(day: str) -> str:
    year, week, _ = date.fromisoformat(day).isocalendar()
    return f"{year}-W{week:02}"


PERIODS: Final[dict[str, Callable[[str], str]]] = {Period.DAY: lambda day: day, Period.WEEK: _week, Period.MONTH: lambda day: day[:7]}


def _keys(table: Table, name: str) -> KeyOf:
    if name in PERIODS and table.when:
        key, period_of = table.when.key, PERIODS[name]
        return lambda row: [period_of(str(row[key])[:10])] if row.get(key) else []
    return lambda row: values_of(row.get(name))


def _by_column(table: Table, name: str) -> Column:
    column = table.column(name)
    return replace(column, shown=True, wide=False) if column else Column(name, ColumnKind.PERIOD, facet=False)


def _ordered(table: Table, name: str, found: Counter[str]) -> list[str]:
    if name in PERIODS:
        return sorted(found)
    order = {value: index for index, value in enumerate(table.labels.get(name, {}))}
    return sorted(found, key=lambda value: (-found[value], order.get(value, len(order)), value))


def _measure(column: Column | None, rows: Sequence[Row]) -> float | None:
    """How many rows there are, or what a column of numbers adds up to in them."""
    if column is None:
        return len(rows) or None
    found: float | None = totals([column], rows).get(column.key)
    return found


@dataclass(frozen=True, slots=True)
class Grouped:
    table: Table
    rows: list[Row]
    totals: Json
    """The last line. It is made from the rows, never from the groups: a row may stand in several of them, or in none."""


def group(table: Table, rows: Sequence[Row], question: Question) -> Grouped:
    """A table of its own: what the page, the board and every file get in place of the rows."""
    made = _split(table, rows, question) if question.split else _summed(table, rows, question)
    return replace(made, rows=_in_order(made, question))


def _in_order(made: Grouped, question: Question) -> list[Row]:
    """The order that was asked for, when it is by a column of this table. A group without a value there comes last."""
    key = question.ordered.removeprefix("-")
    if made.table.column(key) is None:
        return made.rows

    def worth(row: Row) -> tuple[float, str]:
        value = row[key]
        return (value, "") if isinstance(value, int | float) else (0, made.table.label(key, str(value)).casefold())

    known = sorted((row for row in made.rows if row.get(key) is not None), key=worth, reverse=question.ordered.startswith("-"))
    return known + [row for row in made.rows if row.get(key) is None]


def _boxes(rows: Sequence[Row], keys: KeyOf) -> tuple[dict[str, list[Row]], Counter[str]]:
    boxes: dict[str, list[Row]] = defaultdict(list)
    for row in rows:
        for value in keys(row):
            boxes[value].append(row)
    return boxes, Counter({value: len(held) for value, held in boxes.items()})


def _summed(table: Table, rows: Sequence[Row], question: Question) -> Grouped:
    boxes, counts = _boxes(rows, _keys(table, question.group))
    added = [column for column in question.columns if column.kind in NUMBERS and column.total is not ColumnTotal.NONE]
    columns = (_by_column(table, question.group), number(ROWS), *(replace(column, shown=True) for column in added))
    made: list[Row] = [
        {question.group: value, ROWS: counts[value], **totals(added, boxes[value])} for value in _ordered(table, question.group, counts)
    ]
    return Grouped(replace(table, columns=columns), made, {ROWS: len(rows), **totals(added, rows)})


def _ends(measured: Column | None, every: Sequence[Row], beyond: Sequence[Row], others: set[str]) -> Row:
    """The last cells of a line: what the shown columns leave out, only when they leave out something, and the whole."""
    rest = {REST: _measure(measured, beyond)} if others else {}
    return {**rest, TOTAL: _measure(measured, every)}


def _split(table: Table, rows: Sequence[Row], question: Question) -> Grouped:
    boxes, counts = _boxes(rows, _keys(table, question.group))
    inner = _keys(table, question.split)
    whole, across = _boxes(rows, inner)
    ordered = _ordered(table, question.split, across)
    values, others = ordered[:MOST_SPLITS], set(ordered[MOST_SPLITS:])

    def beyond(some: Sequence[Row]) -> list[Row]:
        return [row for row in some if not others.isdisjoint(inner(row))]

    measured = table.column(question.measure)
    kind = measured.kind if measured else ColumnKind.NUMBER
    total = measured.total if measured else ColumnTotal.SUM
    splits = [Column(f"{question.split}:{value}", kind, total, facet=False, title=table.label(question.split, value)) for value in values]
    made: list[Row] = []
    for value in _ordered(table, question.group, counts):
        parts, _ = _boxes(boxes[value], inner)
        cells = {column.key: _measure(measured, parts.get(name, [])) for column, name in zip(splits, values, strict=True)}
        made.append({question.group: value, **cells, **_ends(measured, boxes[value], beyond(boxes[value]), others)})
    ends = [Column(key, kind, total, facet=False) for key in ((REST, TOTAL) if others else (TOTAL,))]
    columns = (_by_column(table, question.group), *splits, *ends)
    across_all = {column.key: _measure(measured, whole[name]) for column, name in zip(splits, values, strict=True)}
    last = {key: value for key, value in {**across_all, **_ends(measured, rows, beyond(rows), others)}.items() if value is not None}
    return Grouped(replace(table, columns=columns), made, last)
