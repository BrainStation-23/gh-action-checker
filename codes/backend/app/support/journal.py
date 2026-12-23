"""One line for each thing that happened: when, how bad, who, what, where and why.

The names of learners and of their repos never reach it: `MASK` is told them when the results are read, and every line is
looked through before it is written.
"""

from __future__ import annotations

import json
import logging
import re
import traceback
from collections.abc import Iterable
from contextvars import ContextVar
from datetime import datetime
from pathlib import Path
from typing import Final
from urllib.parse import unquote, urlsplit

from app.enums import LogForm
from app.settings import ROOT, Settings
from app.support.channels import Channels

ASKED: Final[ContextVar[str]] = ContextVar("asked", default="")
"""The number of the question being answered: every line written meanwhile carries it."""
HIDDEN: Final = "…"
TALKATIVE: Final = ("fontTools",)
"""Libraries that tell every step of their work: only what goes wrong is kept."""
SHORTEST: Final = 3
LONGEST: Final = 400
LONGEST_TRACE: Final = 6000
PLAIN: Final = re.compile(r"[^\s\"=\x00-\x1f\x7f-\x9f]+")
CONTROL: Final = re.compile(r"[\x7f-\x9f]")
"""JSON writes the lower control signs as numbers, but not these: a terminal would obey them."""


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


def reason(error: BaseException) -> str:
    """The kind of an error and the first line of what it says."""
    said = str(error).strip().partition("\n")[0]
    return f"{type(error).__name__}: {said}" if said else type(error).__name__


class Journal:
    """Writes for one part of the app, which is `who` unless a line names someone else."""

    def __init__(self, who: str) -> None:
        self._log = logging.getLogger(who)

    def note(self, what: str, why: str = "", **more: object) -> None:
        self._put(logging.INFO, what, why, None, more)

    def warn(self, what: str, why: str | BaseException = "", **more: object) -> None:
        """Something the app can do without for now."""
        self._put(logging.WARNING, what, reason(why) if isinstance(why, BaseException) else why, None, more)

    def fault(self, what: str, error: BaseException, **more: object) -> None:
        """Something nobody planned for: with the lines of code that led there."""
        self._put(logging.ERROR, what, reason(error), error, more)

    def write(self, level: int, what: str, why: str = "", **more: object) -> None:
        self._put(level, what, why, None, more)

    def _put(self, level: int, what: str, why: str, error: BaseException | None, more: dict[str, object]) -> None:
        self._log.log(level, "%s", what, exc_info=error, extra={"told": {"why": why, **more}}, stacklevel=3)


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

    def format(self, record: logging.LogRecord) -> str:
        """A line of another library has the same parts: its own name is who."""
        more: dict[str, object] = getattr(record, "told", {})
        error = record.exc_info[1] if record.exc_info else None
        here = f"{_inside(record.pathname) or record.name}:{record.lineno}"
        told: dict[str, object] = {
            "when": datetime.fromtimestamp(record.created).astimezone().isoformat(timespec="milliseconds"),
            "level": record.levelname.lower(),
            "who": record.name,
            "what": record.getMessage(),
            "where": (_broke_at(error) if error else None) or here,
            "why": reason(error) if error else "",
            "id": ASKED.get(),
            **more,
        }
        safe = {key: CONTROL.sub(HIDDEN, MASK(str(value)))[:LONGEST] for key, value in told.items() if value not in ("", None)}
        trace = MASK("".join(traceback.format_exception(error))).rstrip()[-LONGEST_TRACE:] if error else ""
        if self._form is LogForm.JSON:
            return json.dumps({**safe, "trace": trace} if trace else safe, ensure_ascii=False)
        return "\n".join(filter(None, (_as_text(safe), trace)))


def _as_text(told: dict[str, str]) -> str:
    when, level = told.pop("when"), told.pop("level")
    parts = (f"{key}={value if PLAIN.fullmatch(value) else json.dumps(value, ensure_ascii=False)}" for key, value in told.items())
    return f"{when} {level.upper():<7} {' '.join(parts)}"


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
