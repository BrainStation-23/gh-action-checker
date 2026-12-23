"""What one run did: its jobs, their steps, what they complained about, and the text they printed. One shape for every host."""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Final

from app.contracts import Json
from app.enums import LogMark, RunResult

MOST_LINES: Final = 4000
LONGEST: Final = 600
ANSI: Final = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07\x1b]*\x07|[\x00-\x08\x0b-\x1f]")
STAMP: Final = re.compile(r"^\ufeff?(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.\d+)?Z(?: (?:\d\d[A-Z][+ ]?)?)? ?")
MARKS: Final = {
    "##[group]": LogMark.GROUP,
    "##[error]": LogMark.ERROR,
    "##[warning]": LogMark.WARNING,
    "##[notice]": LogMark.NOTICE,
    "##[command]": LogMark.COMMAND,
    "[command]": LogMark.COMMAND,
    "##[section]": LogMark.GROUP,
    "$ ": LogMark.COMMAND,
    "ERROR: ": LogMark.ERROR,
    "WARNING: ": LogMark.WARNING,
}
ENDS: Final = ("##[endgroup]", "section_end:")


@dataclass(frozen=True, slots=True)
class Step:
    name: str
    result: RunResult
    seconds: int | None


@dataclass(frozen=True, slots=True)
class Job:
    id: int
    name: str
    result: RunResult
    started: str | None
    seconds: int | None
    machine: str
    steps: tuple[Step, ...] = ()

    def json(self) -> Json:
        return {
            "id": self.id,
            "name": self.name,
            "result": self.result.value,
            "at": self.started,
            "seconds": self.seconds,
            "machine": self.machine,
            "steps": [[step.name, step.result.value, step.seconds] for step in self.steps],
        }


@dataclass(frozen=True, slots=True)
class Note:
    """Something a job complained about, and where."""

    mark: LogMark
    text: str
    path: str
    line: int

    def json(self) -> Json:
        return {"mark": self.mark.value, "text": self.text[:LONGEST], "path": self.path, "line": self.line}


@dataclass(frozen=True, slots=True)
class RunPaths:
    """Where a host tells about one run. {repo}, {id} as in Part; {run} and {job} are numbers."""

    run: str
    jobs: str
    log: str
    read_run: Callable[[Any], Json]
    read_jobs: Callable[[Any], list[Job]]
    log_hosts: tuple[str, ...] = ()
    """Other hosts a log may be handed over by, by the end of their name."""
    log_signed: bool = False
    """The host gives a log only to someone signed in, so it takes CODE_HOST_TOKEN."""
    notes: str = ""
    read_notes: Callable[[Any], list[Note]] | None = None


def _seconds(start: datetime | None, end: str) -> int | None:
    return round((datetime.fromisoformat(end) - start).total_seconds()) if start else None


def _marked(text: str) -> tuple[LogMark, str]:
    for sign, mark in MARKS.items():
        if text.startswith(sign):
            return mark, text.removeprefix(sign)
    return LogMark.PLAIN, text


def read_log(text: str) -> Json:
    """The newest lines, each with its second since the start and what kind of line it is."""
    lines: list[list[str | int | None]] = []
    start: datetime | None = None
    every = text.splitlines()
    for raw in every[-MOST_LINES:]:
        stamp = STAMP.match(raw)
        if stamp and not start:
            start = datetime.fromisoformat(stamp[1])
        body = ANSI.sub("", raw[stamp.end() :] if stamp else raw)
        if body.startswith(ENDS):
            continue
        mark, said = _marked(body)
        lines.append([_seconds(start, stamp[1]) if stamp else None, mark.value, said[:LONGEST]])
    return {"lines": lines, "cut": len(every) > MOST_LINES}
