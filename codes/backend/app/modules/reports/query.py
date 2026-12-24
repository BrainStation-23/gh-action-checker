"""Which rows were asked for. One question serves the page, the board and every file, so they can never disagree."""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import datetime
from typing import Final, Self

from app.contracts import Asked, BadQuestion, Json
from app.enums import ColumnKind, ColumnTotal, PageSize, Period, ReportName, Veil
from app.modules.reports.columns import NUMBERS, Column, Row, Table, Value
from app.settings import NOTHING

TIME: Final = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}(T[0-9]{2}:[0-9]{2})?")
NUMBER: Final = re.compile(r"-?[0-9]{1,9}(\.[0-9]{1,3})?")
MOST_WORDS: Final = 60
LONGEST: Final = 120
LONGEST_LIST: Final = 1200
"""The names of all columns of the widest report fit in it."""
MOST_PAGES: Final = 9999
ROWS: Final = "rows"
REST: Final = "rest"
TOTAL: Final = "total"
"""The columns a grouped table has of its own."""
TELLS: Final[Mapping[str, Veil]] = {
    "learner": Veil.PERSON,
    "repo": Veil.PERSON,
    "branch": Veil.BRANCH,
    "checked": Veil.BRANCH,
    "place": Veil.BRANCH,
    "sha": Veil.COMMIT,
    "title": Veil.COMMIT,
    "commits": Veil.COMMIT,
    "signed": Veil.COMMIT,
}
"""The columns that tell who a person is, each by the kind a reader can hide. How many commits there are is one of them."""
ROWS_TELL: Final[Mapping[str, Veil]] = {ReportName.COMMITS: Veil.COMMIT}
"""What the number of rows tells, where a row is something that can be hidden."""
KINDS: Final[Mapping[str, frozenset[Veil]]] = {**{kind.value: frozenset({kind}) for kind in Veil}, NOTHING: frozenset()}
"""What a word of `unseen` hides."""
OF_ROWS: Final = frozenset({ROWS, REST, TOTAL})


def tells(table: Table, key: str, measure: str = "") -> str:
    """The kind a column tells of, or nothing. In a table that was added up it is that of what was added."""
    if key in TELLS or (key not in OF_ROWS and ":" not in key):
        return TELLS.get(key, "")
    return (TELLS if measure else ROWS_TELL).get(measure or table.name, "")


def _columns(table: Table, text: str) -> tuple[Column, ...]:
    found = [table.column(key) for key in text.split(",") if key]
    if None in found:
        raise BadQuestion("cols")
    return tuple(column for column in found if column)


def _number(text: str) -> float:
    if not NUMBER.fullmatch(text):
        raise BadQuestion("a number")
    return float(text)


def _time(text: str, rest: str) -> str:
    if not TIME.fullmatch(text):
        raise BadQuestion("a time")
    try:
        datetime.fromisoformat(text)
    except ValueError:
        raise BadQuestion("a time") from None
    return text if "T" in text else f"{text}T{rest}"


@dataclass(slots=True)
class Question:
    find: str = ""
    unseen: set[Veil] = field(default_factory=set)
    """What the reader hides. The words are not looked for in it, as a match would tell what it says."""
    picked: dict[str, set[str]] = field(default_factory=dict)
    refused: dict[str, set[str]] = field(default_factory=dict)
    """The values a row must not have."""
    least: dict[str, float] = field(default_factory=dict)
    most: dict[str, float] = field(default_factory=dict)
    since: str = ""
    until: str = ""
    sort: str = ""
    ordered: str = ""
    """The order that was asked for, empty when it is the report's own."""
    page: int = 1
    per: int = int(PageSize.SOME)
    board: str = ""
    columns: tuple[Column, ...] = ()
    group: str = ""
    """What the rows are added up by: a choice, or a stretch of time."""
    split: str = ""
    measure: str = ""

    @classmethod
    def read(cls, asked: Asked, table: Table, sort: str) -> Self:
        if len(asked) > MOST_WORDS or any(len(value) > (LONGEST_LIST if name == "cols" else LONGEST) for name, value in asked):
            raise BadQuestion("too long")
        question = cls(sort=sort, columns=tuple(column for column in table.columns if column.shown))
        for name, value in asked:
            question._take(name, value, table)
        question._order(table)
        return question

    def _order(self, table: Table) -> None:
        key = self.ordered.removeprefix("-")
        own = {ROWS, REST, TOTAL, self.group} if self.group else set()
        if not key or key in own or (self.split and key.startswith(f"{self.split}:")):
            return
        self._known(table, key, numbers=False)
        self.sort = self.ordered

    def _take(self, name: str, value: str, table: Table) -> None:
        part, _, key = name.partition(".")
        match part:
            case "q":
                self.find = " ".join(value.casefold().split())
            case "unseen" if value in KINDS:
                self.unseen |= KINDS[value]
            case "is" | "not":
                (self.picked if part == "is" else self.refused).setdefault(self._known(table, key, facet=True), set()).add(value)
            case "min" | "max":
                (self.least if part == "min" else self.most)[self._known(table, key)] = _number(value)
            case "from":
                self.since = _time(value, "00:00")
            case "to":
                self.until = _time(value, "23:59")
            case "sort":
                self.ordered = value
            case "page" | "per":
                self._turn(part, value)
            case "board":
                self.board = self._known(table, value, facet=True)
            case "group":
                self.group = self._grouping(table, value)
            case "split":
                self.split = self._grouping(table, value)
            case "measure" if value:
                self.measure = self._known(table, value)
            case "cols":
                self.columns = _columns(table, value) or self.columns
            case "lang":
                return
            case _:
                raise BadQuestion(name)

    def _turn(self, part: str, value: str) -> None:
        """Which page, and how many rows are on one."""
        if part == "page" and value.isdecimal() and 0 < int(value) <= MOST_PAGES:
            self.page = int(value)
        elif part == "per" and value in PageSize:
            self.per = int(value)
        else:
            raise BadQuestion(part)

    @staticmethod
    def _grouping(table: Table, key: str) -> str:
        column = table.column(key)
        fits = table.when is not None if key in Period else column is not None and column.kind is ColumnKind.CHOICE
        if key and not fits:
            raise BadQuestion(key)
        return key

    @staticmethod
    def _known(table: Table, key: str, *, facet: bool = False, numbers: bool = True) -> str:
        column = table.column(key)
        fits = column and (column.kind is ColumnKind.CHOICE and column.facet if facet else not numbers or column.kind in NUMBERS)
        if not fits:
            raise BadQuestion(key)
        return key


def values_of(value: Value) -> list[str]:
    if isinstance(value, list):
        return value
    return [] if value is None else [str(value)]


@dataclass(slots=True)
class Found:
    rows: list[Row]
    facets: dict[str, Counter[str]]
    """For each choice, how many rows each of its values would give with the other filters as they are."""
    days: Counter[str]
    """The rows of each day, as if no range was asked for."""
    numbers: dict[str, list[float]]
    """The values of each number, as if nothing was asked of that one."""

    def measure(self, row: Row, outside: Collection[str]) -> None:
        for key in outside or self.numbers:
            if isinstance(value := row.get(key), int | float):
                self.numbers[key].append(value)


def _said(table: Table, row: Row, unseen: Collection[Veil]) -> str:
    texts = (
        table.label(column.key, value)
        for column in table.columns
        if column.kind in {ColumnKind.TEXT, ColumnKind.CHOICE} and TELLS.get(column.key) not in unseen
        for value in values_of(row.get(column.key))
    )
    return " ".join(texts).casefold()


def _reads(table: Table, question: Question, row: Row) -> bool:
    if not question.find:
        return True
    said = _said(table, row, question.unseen)
    return all(word in said for word in question.find.split())


def _day(when: Column | None, row: Row) -> str:
    return str(row.get(when.key) or "")[:10] if when else ""


def _timely(when: Column | None, question: Question, row: Row) -> bool:
    """By the clock of whoever wrote the row, which is the time the page shows."""
    if not when or not (question.since or question.until):
        return True
    written = str(row.get(when.key) or "")
    moment = written[:16] if "T" in written else f"{written}T00:00"
    return bool(written) and moment >= question.since and (not question.until or moment <= question.until)


def _outside(question: Question, row: Row) -> set[str]:
    """The numbers of the row that are not in the range asked for them."""

    def fits(key: str) -> bool:
        value = row.get(key)
        return isinstance(value, int | float) and question.least.get(key, value) <= value <= question.most.get(key, value)

    return {key for key in {*question.least, *question.most} if not fits(key)}


def _missed(question: Question, row: Row) -> list[str]:
    """The choices that leave this row out: it has none of the picked values, or one of the refused."""
    lacks = {key for key, wanted in question.picked.items() if wanted.isdisjoint(values_of(row.get(key)))}
    return [*lacks, *(key for key, bad in question.refused.items() if key not in lacks and not bad.isdisjoint(values_of(row.get(key))))]


def _count(found: Found, table: Table, question: Question, row: Row, outside: Collection[str]) -> None:
    """A row that is out by one choice still counts for that choice, so its other answers show what they would bring."""
    missed, timely = _missed(question, row), _timely(table.when, question, row)
    if not missed and timely:
        found.measure(row, outside)
    if outside:
        return
    if not missed:
        found.days[_day(table.when, row)] += 1
    if not timely:
        return
    if not missed:
        found.rows.append(row)
    if len(missed) <= 1:
        for key in missed or found.facets:
            found.facets[key].update(values_of(row.get(key)))


def find(table: Table, question: Question) -> Found:
    choices = [column.key for column in table.columns if column.kind is ColumnKind.CHOICE and column.facet]
    numbers = [column.key for column in table.columns if column.kind in NUMBERS]
    found = Found([], {key: Counter() for key in choices}, Counter(), {key: [] for key in numbers})
    for row in table.rows:
        outside = _outside(question, row)
        if len(outside) <= 1 and _reads(table, question, row):
            _count(found, table, question, row, outside)
    del found.days[""]
    found.rows = _sorted(table, question.sort, found.rows)
    return found


def _sorted(table: Table, sort: str, rows: list[Row]) -> list[Row]:
    column = table.column(sort.removeprefix("-"))
    if not column:
        return rows
    key = column.key
    known = [row for row in rows if row.get(key) not in (None, [])]
    empty = [row for row in rows if row.get(key) in (None, [])]
    order = {value: index for index, value in enumerate(table.labels.get(key, {}))}
    named = key in {"learner", "language", "tool", "stack", "assistant", "method"} or not order

    def rank(row: Row) -> tuple[float, str]:
        value = row[key]
        if isinstance(value, int | float):
            return value, ""
        texts = values_of(value)
        return (0, " ".join(table.label(key, text) for text in texts).casefold()) if named else (order.get(texts[0], len(order)), "")

    return sorted(known, key=rank, reverse=sort.startswith("-")) + empty


def totals(columns: Sequence[Column], rows: Sequence[Row]) -> Json:
    found: Json = {}
    repos = list({str(row.get("repo") or index).lower(): row for index, row in enumerate(rows)}.values())
    for column in columns:
        numbers = [value for row in (repos if column.once else rows) if isinstance(value := row.get(column.exact, row.get(column.key)), int | float)]
        if column.total is ColumnTotal.NONE or not numbers:
            continue
        whole = sum(numbers)
        found[column.key] = round(whole if column.total is ColumnTotal.SUM else whole / len(numbers), 1)
    return found
