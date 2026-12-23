"""The deadline of a paper as a calendar file, with a reminder a day before."""

from __future__ import annotations

import re
from collections.abc import Iterator, Sequence
from datetime import UTC, datetime
from hashlib import sha256
from typing import Final

LONGEST: Final = 74
"""The bytes a line may have: RFC 5545 counts bytes, and a Bangla letter is three."""
SPECIAL: Final = re.compile(r"([\\;,])")


def _folded(line: str) -> Iterator[str]:
    held = ""
    for letter in line:
        if len(f"{held}{letter}".encode()) > LONGEST:
            yield held
            held = " "
        held += letter
    yield held


def _said(name: str, text: str) -> str:
    return f"{name}:{SPECIAL.sub(r'\\\1', text).replace('\n', '\\n')}"


def calendar(title: str, until: datetime, projects: Sequence[str]) -> bytes:
    due, now = (f"{moment.astimezone(UTC):%Y%m%dT%H%M%SZ}" for moment in (until, datetime.now(UTC)))
    lines = [
        *("BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//repo-checker//deadline//EN", "BEGIN:VEVENT"),
        f"UID:{due}-{sha256(title.encode()).hexdigest()[:16]}",
        *(f"DTSTAMP:{now}", f"DTSTART:{due}", f"DTEND:{due}"),
        *(_said("SUMMARY", title), _said("DESCRIPTION", "\n".join(projects))),
        *("BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-P1D", _said("DESCRIPTION", title), "END:VALARM"),
        *("END:VEVENT", "END:VCALENDAR", ""),
    ]
    return "\r\n".join(part for line in lines for part in "\r\n".join(_folded(line)).split("\r\n")).encode()
