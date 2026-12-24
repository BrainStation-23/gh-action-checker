"""The logs a repo keeps of the work with AI, in every form they come in. It counts entries and never keeps what they say."""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date
from typing import Final, Self

from app.contracts import Json
from app.enums import LogEvent
from app.support.say import here

LABEL: Final = re.compile(r"^[-*\s]*\*\*([A-Za-z][^*\n]{0,60}?):?\*\*:?\s*(.*)$")
DAY: Final = re.compile(r"\d{4}-\d\d-\d\d")
MOMENT: Final = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?(?:\.\d+)?Z")
HEADED: Final = re.compile(r"^#+\s*(\d{4}-\d\d-\d\d)")
DATED: Final = re.compile(r"^[-*\s]*(?:[\[(][\[(*]*)?(\d{4}-\d\d-\d\d)")


PERSON: Final = frozenset({LogEvent.PROMPT, LogEvent.ANSWER, LogEvent.APPROVAL, LogEvent.SENT_BACK})
"""A person's turns in the talk with the AI."""


def real_day(found: re.Match[str] | None) -> str:
    """The day a pattern found; empty when no calendar has it, as with a 2026-02-31 somebody typed."""
    try:
        return date.fromisoformat(found[found.lastindex or 0]).isoformat() if found else ""
    except ValueError:
        return ""


def _day_here(text: str) -> str:
    """The day of a tool's own stamp, by the clock of this server."""
    moment = MOMENT.search(text)
    try:
        return here(moment.group())[:10] if moment else ""
    except (ValueError, OverflowError):
        return ""


def pattern(text: str) -> re.Pattern[str]:
    return re.compile(text, re.IGNORECASE)


def _patterns(data: Mapping[str, str]) -> dict[str, re.Pattern[str]]:
    return {name: pattern(text) for name, text in data.items()}


@dataclass(frozen=True, slots=True)
class LogRules:
    files: re.Pattern[str]
    labels: dict[str, re.Pattern[str]]
    headings: tuple[tuple[LogEvent, re.Pattern[str]], ...]
    nothing: re.Pattern[str]
    person: tuple[tuple[LogEvent, re.Pattern[str]], ...]
    events: dict[str, LogEvent]
    table: dict[str, re.Pattern[str]]
    billed: str
    bill: dict[str, str]
    """The name of an amount by its label in the log."""

    @classmethod
    def read(cls, data: Json) -> Self:
        logs = data["logs"]
        return cls(
            re.compile(logs["files"]),
            _patterns(logs["labels"]),
            tuple((LogEvent(kind), pattern(text)) for kind, text in logs["headings"].items()),
            pattern(logs["nothing"]),
            tuple((LogEvent(kind), pattern(text)) for kind, text in logs["person"].items()),
            {name: LogEvent(kind) for kind, names in logs["events"].items() for name in names},
            _patterns(logs["table"]),
            logs["bill"]["of"],
            {label: name for name, label in logs["bill"]["labels"].items()},
        )

    def said(self, words: str, otherwise: LogEvent) -> LogEvent | None:
        """What a person's words are, or None when the log says that nobody said anything."""
        if self.nothing.match(words):
            return None
        return next((kind for kind, found in self.person if found.match(words)), otherwise)


@dataclass(frozen=True, slots=True)
class Entry:
    kind: LogEvent
    day: str
    path: str
    line: int

    @property
    def asked(self) -> bool:
        return self.kind in PERSON


@dataclass(frozen=True, slots=True)
class Bill:
    """What a log wrote down of the tokens and the price of one stage."""

    amounts: dict[str, str]
    path: str
    line: int


@dataclass(frozen=True, slots=True)
class Move:
    """A step the tool took with one of its own hands, by the name it gives it."""

    name: str
    path: str
    line: int


@dataclass(frozen=True, slots=True)
class Log:
    entries: tuple[Entry, ...] = ()
    bills: tuple[Bill, ...] = ()
    moves: tuple[Move, ...] = ()
    machine: frozenset[str] = frozenset()
    """The files a tool wrote by itself: they are no documents."""

    def json(self) -> Json:
        kinds = Counter(entry.kind for entry in self.entries)
        days: defaultdict[str, Counter[LogEvent]] = defaultdict(Counter)
        asked = Counter(entry.day for entry in self.entries if entry.asked)
        for entry in self.entries:
            days[entry.day][entry.kind] += 1
        return {
            "entries": len(self.entries),
            "asked": asked.total(),
            "helpers": kinds[LogEvent.HELPER],
            "days": [[day, found.total(), asked[day]] for day, found in sorted(days.items()) if day],
            "kinds": {kind.value: kinds[kind] for kind in LogEvent if kinds[kind]},
            "events": [[day, {kind.value: found[kind] for kind in LogEvent if found[kind]}] for day, found in sorted(days.items()) if day],
        }


@dataclass(slots=True)
class _Block:
    day: str
    line: int
    times: set[str] = field(default_factory=set)
    kind: LogEvent = LogEvent.OTHER
    replied: bool = False
    waits: bool = False
    """The person's words are on a line of their own below the label."""
    event: str = ""
    headed: bool = False
    """It began with a heading that has the day."""
    amounts: dict[str, str] = field(default_factory=dict)


@dataclass(frozen=True, slots=True)
class _Columns:
    time: int
    action: int | None
    actor: int | None
    gate: int | None

    @classmethod
    def of(cls, cells: Sequence[str], rules: Mapping[str, re.Pattern[str]]) -> Self | None:
        def column_of(name: str) -> int | None:
            return next((index for index, cell in enumerate(cells) if rules[name].search(cell.strip("* `"))), None)

        time, action, actor = column_of("time"), column_of("action"), column_of("actor")
        if time is None or (action is None and actor is None):
            return None
        return cls(time, action, actor, column_of("gate"))


class _Reading:
    """One log, read line by line. A block of labels, a row, a heading and a dated line are each an entry."""

    def __init__(self, path: str, rules: LogRules, *, by_tool: bool = False) -> None:
        self._entries: list[Entry] = []
        self._asides: list[Entry] = []
        """Questions and answers told by a heading: a log with events tells them again."""
        self._dated: list[Entry] = []
        self._headed: list[Entry] = []
        self._by_tool = by_tool
        """Only a tool's own clock is trusted to mean the zone it writes."""
        self._has_events = False
        self.bills: list[Bill] = []
        self.moves: list[Move] = []
        self._path, self._rules = path, rules
        self._day = ""
        self._block: _Block | None = None
        self._in_table = False
        self._columns: _Columns | None = None

    def read(self, text: str) -> Self:
        for index, line in enumerate(text.splitlines(), 1):
            if line.lstrip().startswith("|"):
                self._row(line, index)
            elif line.strip():
                self._in_table = False
                self._line(line, index)
        self._close()
        return self

    @property
    def entries(self) -> list[Entry]:
        """Dated lines and headings only count in a log that has no other form of entry: elsewhere they are part of one."""
        told = self._entries + ([] if self._has_events else self._asides)
        return told or max(self._dated, self._headed, key=len)

    @property
    def machine(self) -> bool:
        return any(entry.kind is LogEvent.CHECK for entry in self._entries) or bool(self.moves)

    def _line(self, line: str, line_number: int) -> None:
        if line.startswith("#"):
            self._heading(line, line_number)
            return
        found = LABEL.match(line) if "**" in line else None
        if found:
            self._label(found.group(1).strip().lower(), found.group(2).strip(), line_number)
            return
        if self._block and self._block.waits:
            self._said(self._block, line)
            return
        day = real_day(DATED.match(line))
        if day:
            self._dated.append(Entry(LogEvent.OTHER, day, self._path, line_number))

    def _heading(self, line: str, line_number: int) -> None:
        if not line.startswith("###"):
            self._close()
        day = real_day(HEADED.match(line))
        if day:
            self._close()
            self._day = day
            self._block = _Block(self._day, line_number, headed=True)
        for kind, words in self._rules.headings:
            if words.match(line):
                self._asides.append(Entry(kind, self._day, self._path, line_number))

    def _label(self, label: str, value: str, line_number: int) -> None:
        labels, block = self._rules.labels, self._block
        if labels["time"].match(label):
            self._time(label, value, line_number)
            return
        if labels["tool"].match(label):
            self.moves.append(Move(value, self._path, line_number))
        if block is None:
            return
        block.waits = False
        if labels["event"].match(label):
            self._has_events = True
            block.event = value
            block.kind = self._rules.events.get(value, LogEvent.OTHER)
        elif labels["prompt"].match(label):
            block.replied = True
        elif labels["person"].match(label) and block.kind not in PERSON and not block.event:
            block.replied = block.replied or label.endswith("response")
            block.waits = not value
            if value:
                self._said(block, value)
        elif label in self._rules.bill:
            block.amounts[self._rules.bill[label]] = value

    def _time(self, label: str, value: str, line_number: int) -> None:
        day = real_day(DAY.search(value))
        if not day:
            return
        self._day = (_day_here(value) if self._by_tool else "") or day
        if self._block is not None and not self._block.times:
            self._block.day = self._day
        if self._block is None or label in self._block.times:
            self._close()
            self._block = _Block(self._day, line_number)
        self._block.times.add(label)

    def _said(self, block: _Block, words: str) -> None:
        block.waits = False
        kind = self._rules.said(words, LogEvent.ANSWER if block.replied else LogEvent.PROMPT)
        if kind:
            block.kind = kind

    def _close(self) -> None:
        block, self._block = self._block, None
        if block is None:
            return
        kept = self._headed if block.headed and not block.times else self._entries
        kept.append(Entry(block.kind, block.day, self._path, block.line))
        if block.event == self._rules.billed and block.amounts:
            self.bills.append(Bill(block.amounts, self._path, block.line))

    def _row(self, line: str, line_number: int) -> None:
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if not self._in_table:
            self._in_table, self._columns = True, _Columns.of(cells, self._rules.table)
            return
        columns = self._columns
        day = real_day(DAY.search(cells[columns.time])) if columns and columns.time < len(cells) else ""
        if columns and day:
            self._entries.append(Entry(self._did(cells, columns), day, self._path, line_number))

    def _did(self, cells: Sequence[str], columns: _Columns) -> LogEvent:
        def cell(column: int | None) -> str:
            return cells[column] if column is not None and column < len(cells) else ""

        rules = self._rules.table
        actor, action = cell(columns.actor), cell(columns.action)
        agent = bool(rules["agent"].search(actor))
        if rules["approved"].search(cell(columns.gate)) or (actor and not agent and rules["approved"].search(action)):
            return LogEvent.APPROVAL
        if agent:
            return LogEvent.PAPER if rules["written"].search(action) else LogEvent.OTHER
        return LogEvent.STEP if actor else LogEvent.OTHER


def _read(path: str, text: str, rules: LogRules) -> _Reading:
    first = _Reading(path, rules).read(text)
    return _Reading(path, rules, by_tool=True).read(text) if first.machine else first


def read_logs(texts: Mapping[str, str], rules: LogRules) -> Log:
    read = [_read(path, text, rules) for path, text in texts.items()]
    return Log(
        tuple(entry for one in read for entry in one.entries),
        tuple(bill for one in read for bill in one.bills),
        tuple(move for one in read for move in one.moves),
        frozenset(path for path, one in zip(texts, read, strict=True) if one.machine),
    )
