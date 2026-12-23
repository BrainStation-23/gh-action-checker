"""The ways the server's log goes out, by LOG_CHANNEL: a class for each, and as many at once as are named."""

from __future__ import annotations

import logging
import sys
from collections.abc import Callable, Mapping
from contextlib import suppress
from dataclasses import dataclass
from logging.handlers import SYSLOG_UDP_PORT, SysLogHandler, TimedRotatingFileHandler
from typing import Final, Self, TextIO

from app.enums import LogChannel
from app.settings import Settings


class Channel(logging.Handler):
    """Remembers whether its last line got out. A line that did not costs nobody an answer."""

    lost: str = ""
    """The kind of error that stopped the last line."""

    def emit(self, record: logging.LogRecord) -> None:
        before, self.lost = self.lost, ""
        super().emit(record)
        if self.lost and self.lost != before:
            with suppress(OSError, ValueError):
                sys.stderr.write(f"{type(self).__name__}: a line of the log was not written: {self.lost}\n")

    def handleError(self, record: logging.LogRecord) -> None:  # noqa: ARG002, N802 - named by the logging module
        """Without the line itself: it was not looked through for names yet."""
        self.lost = type(sys.exception()).__name__


class Stream(Channel, logging.StreamHandler[TextIO]):
    """The error stream: the terminal of `make api`, or `docker compose logs`."""

    def __init__(self, _: Settings) -> None:
        super().__init__(sys.stderr)


class Daily(Channel, TimedRotatingFileHandler):
    """A file that starts anew every midnight. The older ones carry their day and go after LOG_DAYS of them."""

    def __init__(self, settings: Settings) -> None:
        settings.log_file.parent.mkdir(parents=True, exist_ok=True)
        super().__init__(settings.log_file, when="midnight", backupCount=settings.log_days, encoding="utf-8")


class Syslog(Channel, SysLogHandler):
    """The log of this machine or of another one. It goes by datagrams, so nobody hears of one that was lost."""

    ident = "checker: "
    append_nul = False

    def __init__(self, settings: Settings) -> None:
        super().__init__(address(settings.log_syslog))


class Off(Channel, logging.NullHandler):
    """Writes nothing."""

    def __init__(self, _: Settings) -> None:
        super().__init__()


CHANNELS: Final[Mapping[LogChannel, Callable[[Settings], Channel]]] = {
    LogChannel.STDERR: Stream,
    LogChannel.FILE: Daily,
    LogChannel.SYSLOG: Syslog,
    LogChannel.OFF: Off,
}


def address(text: str) -> str | tuple[str, int]:
    """The path of a socket, or a host with a port or without one."""
    if text.startswith("/"):
        return text
    host, _, port = text.rpartition(":")
    if not port.isdecimal():
        host, port = text, ""
    return host.strip("[]") or "127.0.0.1", int(port or SYSLOG_UDP_PORT)


@dataclass(frozen=True, slots=True)
class Channels:
    """The channels in force, and what kept the others from opening."""

    ways: Mapping[LogChannel, Channel]
    shut: Mapping[LogChannel, Exception]

    @classmethod
    def open(cls, settings: Settings) -> Self:
        """The error stream stands in when none of those that were asked for opens."""
        ways: dict[LogChannel, Channel] = {}
        shut: dict[LogChannel, Exception] = {}
        for one in settings.log_channels:
            try:
                ways[one] = CHANNELS[one](settings)
            except (OSError, ValueError) as error:
                shut[one] = error
        return cls(ways or {LogChannel.STDERR: Stream(settings)}, shut)

    def lost(self) -> dict[LogChannel, str]:
        """Those that do not write, and the kind of error that stops each."""
        broke = {one: way.lost for one, way in self.ways.items() if way.lost}
        return {**{one: type(error).__name__ for one, error in self.shut.items()}, **broke}
