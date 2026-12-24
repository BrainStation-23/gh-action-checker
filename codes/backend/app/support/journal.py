"""One line for each thing that happened, on the server or in a reader's browser: who, what, where, when and why.

    {"time", "level", "msg", "who": {"part", "actor"}, "what": {"outcome", "status", "error"},
     "where": {"service", "host", "pid", "source", "route", "page", "card"}, "when": {"took_ms"},
     "why": {"reason", "hint"}, "request_id", ...}

What fits none of the five stands beside them. The browser makes the number of a question and sends it along, so what
the page tells and what the server tells of the same question are found by one `request_id`.

The names of learners and of their repos never reach it: `MASK` is told them when the results are read, and every line is
looked through before it is written.
"""

from __future__ import annotations

import json
import logging
import os
import re
import secrets
import socket
import traceback
from collections.abc import Iterable, Mapping
from contextvars import ContextVar
from datetime import datetime
from pathlib import Path
from typing import Final
from urllib.parse import unquote, urlsplit

from app.enums import LogForm, LogOutcome
from app.settings import ROOT, Settings
from app.support.channels import Channels

ASKED: Final[ContextVar[str]] = ContextVar("asked", default="")
"""The number of the question being answered: every line written meanwhile carries it."""
NUMBER: Final = re.compile(r"[0-9a-f]{16}")
HIDDEN: Final = "…"
SERVICE: Final = "checker"
GROUPS: Final = ("who", "what", "where", "when", "why")
PLACES: Final[Mapping[str, tuple[str, str]]] = {
    "part": ("who", "part"),
    "who": ("who", "actor"),
    "outcome": ("what", "outcome"),
    "status": ("what", "status"),
    "error": ("what", "error"),
    "source": ("where", "source"),
    "route": ("where", "route"),
    "page": ("where", "page"),
    "card": ("where", "card"),
    "file": ("where", "file"),
    "address": ("where", "address"),
    "took_ms": ("when", "took_ms"),
    "reason": ("why", "reason"),
    "hint": ("why", "hint"),
}
"""Where a word of a line belongs. Any other stands beside the five."""
OUTCOMES: Final[Mapping[int, LogOutcome]] = {logging.WARNING: LogOutcome.DEGRADED, logging.ERROR: LogOutcome.FAILED, logging.CRITICAL: LogOutcome.FAILED}
TALKATIVE: Final = ("fontTools",)
"""Libraries that tell every step of their work: only what goes wrong is kept."""
SHORTEST: Final = 3
LONGEST: Final = 400
LONGEST_TRACE: Final = 6000
PLAIN: Final = re.compile(r"[^\s\"=\x00-\x1f\x7f-\x9f]+")
CONTROL: Final = re.compile(r"[\x7f-\x9f]")
"""JSON writes the lower control signs as numbers, but not these: a terminal would obey them."""
IN_TRACE: Final = re.compile(r"[\x00-\x08\x0b-\x1f\x7f-\x9f]")
"""A trace is written as it is, so there the lower ones count too, all but the tab and the end of a line."""


class Mask:
    """Words that are never written. Each group replaces what it said before."""

    def __init__(self) -> None:
        self._groups: dict[str, frozenset[str]] = {}
        self._fits: re.Pattern[str] | None = None

    def hide(self, group: str, words: Iterable[str]) -> None:
        self._groups = {**self._groups, group: frozenset(word for word in words if len(word) >= SHORTEST)}
        every = sorted(frozenset().union(*self._groups.values()), key=len, reverse=True)
        self._fits = re.compile("|".join(map(re.escape, every)), re.IGNORECASE) if every else None

    def __call__(self, text: str) -> str:
        return self._fits.sub(HIDDEN, text) if self._fits else text


MASK: Final = Mask()


def new_number() -> str:
    """For a question that came without one, and for work nobody asked for."""
    return secrets.token_hex(8)


def reason(error: BaseException) -> str:
    """The kind of an error and the first line of what it says."""
    said = str(error).strip().partition("\n")[0]
    return f"{type(error).__name__}: {said}" if said else type(error).__name__


class Journal:
    """Writes for one part of the app. The names of `more` are those of `PLACES`, or any other."""

    def __init__(self, who: str) -> None:
        self._log = logging.getLogger(who)

    def note(self, what: str, why: str = "", **more: object) -> None:
        self._put(logging.INFO, what, why, None, more)

    def warn(self, what: str, why: str | BaseException = "", **more: object) -> None:
        """Something the app can do without for now."""
        if isinstance(why, BaseException):
            more, why = {"error": type(why).__name__, **more}, reason(why)
        self._put(logging.WARNING, what, why, None, more)

    def fault(self, what: str, error: BaseException, **more: object) -> None:
        """Something nobody planned for: with the lines of code that led there."""
        self._put(logging.ERROR, what, reason(error), error, more)

    def write(self, level: int, what: str, why: str = "", **more: object) -> None:
        self._put(level, what, why, None, more)

    def _put(self, level: int, what: str, why: str, error: BaseException | None, more: dict[str, object]) -> None:
        self._log.log(level, "%s", what, exc_info=error, extra={"told": {"reason": why, **more}}, stacklevel=3)


def _inside(path: str) -> str | None:
    """The path of a file of this app from the repo's root; None for a library's."""
    file = Path(path)
    if not file.is_relative_to(ROOT) or "site-packages" in file.parts:
        return None
    return file.relative_to(ROOT).as_posix()


def _broke_at(error: BaseException) -> str | None:
    """The deepest line of this app's own code that an error came through."""
    for frame in reversed(traceback.extract_tb(error.__traceback__)):
        inside = _inside(frame.filename)
        if inside:
            return f"{inside}:{frame.lineno}"
    return None


class Lines(logging.Formatter):
    def __init__(self, form: LogForm) -> None:
        super().__init__()
        self._form = form
        self._from = {"service": SERVICE, "host": socket.gethostname(), "pid": os.getpid()}

    def format(self, record: logging.LogRecord) -> str:
        """A line of another library has the same shape: its own name is the part."""
        error = record.exc_info[1] if record.exc_info else None
        trace = IN_TRACE.sub(HIDDEN, MASK("".join(traceback.format_exception(error)))).rstrip()[-LONGEST_TRACE:] if error else ""
        told = self._told(record, error)
        if self._form is LogForm.JSON:
            return json.dumps({**told, "trace": trace} if trace else told, ensure_ascii=False)
        return "\n".join(filter(None, (_as_text(told), trace)))

    def _told(self, record: logging.LogRecord, error: BaseException | None) -> dict[str, object]:
        here = f"{_inside(record.pathname) or record.name}:{record.lineno}"
        words: dict[str, object] = {
            "part": record.name,
            "outcome": OUTCOMES.get(record.levelno, LogOutcome.FINE).value,
            "error": type(error).__name__ if error else "",
            "source": (_broke_at(error) if error else None) or here,
            "reason": reason(error) if error else "",
            "request_id": ASKED.get(),
            **getattr(record, "told", {}),
        }
        groups: dict[str, dict[str, object]] = {name: {} for name in GROUPS}
        groups["where"].update(self._from)
        beside: dict[str, object] = {}
        for name, value in words.items():
            if value in ("", None):
                continue
            group, key = PLACES.get(name, ("", name))
            (groups[group] if group else beside)[key] = _safe(value)
        return {
            "time": datetime.fromtimestamp(record.created).astimezone().isoformat(timespec="milliseconds"),
            "level": record.levelname.lower(),
            "msg": _safe(record.getMessage()),
            **{name: held for name, held in groups.items() if held},
            **beside,
        }


def _safe(value: object) -> object:
    """A number stays one. Any text is looked through for names and for signs a terminal would obey."""
    if isinstance(value, dict):
        return {key: _safe(one) for key, one in value.items() if one not in ("", None)}
    return value if isinstance(value, int | float) else CONTROL.sub(HIDDEN, MASK(str(value)))[:LONGEST]


def _as_text(told: Mapping[str, object]) -> str:
    """The same on one line for a person's eyes, without what every line of this machine shares."""
    parts: list[str] = []
    for name, value in told.items():
        if name in {"time", "level"}:
            continue
        held = {f"{name}.{key}": one for key, one in value.items() if key not in {"service", "host", "pid"}} if isinstance(value, dict) else {name: value}
        parts += [f"{key}={one if PLAIN.fullmatch(one) else json.dumps(one, ensure_ascii=False)}" for key, one in ((key, str(one)) for key, one in held.items())]
    return f"{told['time']} {str(told['level']).upper():<7} {' '.join(parts)}"


def _secrets(settings: Settings) -> list[str]:
    """What the environment holds that no line may show."""
    try:
        password = urlsplit(settings.redis_url).password or ""
    except ValueError:
        password = settings.redis_url
    return [settings.code_host_token, password, unquote(password)]


def open_journal(settings: Settings) -> Channels:
    """Every line of the app and of its libraries goes out in one form, by each channel. One that does not open is told by the others."""
    MASK.hide("secrets", _secrets(settings))
    channels = Channels.open(settings)
    for way in channels.ways.values():
        way.setFormatter(Lines(settings.log_form))
    logging.basicConfig(level=settings.log_level.upper(), handlers=list(channels.ways.values()), force=True)
    for name in TALKATIVE:
        logging.getLogger(name).setLevel(logging.WARNING)
    for one, error in channels.shut.items():
        Journal("log").fault("a channel of the log does not open", error, channel=one.value)
    return channels
