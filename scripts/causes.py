"""Why a command failed, in words, and whether it says anything about the work. What the checker's own machine or a
package server did wrong is never held against a learner: that check has no result and is to be run again.
The known signs are in config/rules.yml (causes)."""

from __future__ import annotations

import re
from dataclasses import dataclass

import rules

MOST = 220
LAST = 600  # lines of the output that are looked at
END = 60  # a server's trouble that came earlier was got over
ERROR = re.compile(r"\berr(?:or)?\b|exception|cannot|not found|failed|missing|denied|refused", re.IGNORECASE)
NOISE = re.compile(r"npm (?:error|ERR!) (?:A complete log|code|path|command|errno|Lifecycle|workspace|location)|^make(?:\[\d+\])?: \*\*\*|^\s*at |^#\d+ (?:DONE|CACHED)")
COLOUR = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]")
STAMP = re.compile(r"^#\d+ (?:\d+\.\d+ )?")
"""A password inside an address, as in postgres://name:secret@host."""
PASSWORD = re.compile(r"(\w+://[^\s:/@]+:)[^\s@]+@")


@dataclass(frozen=True)
class Cause:
    why: str
    line: str
    ours: bool  # the runner's or a server's doing, not the project's

    def text(self) -> str:
        return ": ".join(part for part in (self.why, self.line) if part)


def lines_of(output: str) -> list[str]:
    plain = (STAMP.sub("", COLOUR.sub("", line)).strip() for line in output.splitlines())
    return [PASSWORD.sub(r"\1***@", line) for line in plain if line]


def cause_of(output: str) -> Cause:
    """The first known sign from the end, else the last line that speaks of an error."""
    lines = [line for line in lines_of(output)[-LAST:] if not NOISE.search(line)]
    for sign in rules.causes():
        near = lines[-END:] if sign.ours else lines
        found = next((line for line in reversed(near) if sign.pattern.search(line)), None)
        if found:
            return Cause(sign.why, found[:MOST], sign.ours)
    spoken = [line for line in lines if ERROR.search(line)]
    return Cause("", (spoken or lines or [""])[-1][:MOST], False)
