"""The files and lines the last check of a learner named: CodeQL's first places of each rule, and those in the marks."""

from __future__ import annotations

import re
from collections.abc import Iterator
from typing import Final

from app.contracts import Json, NamedPlace

PLACE: Final = re.compile(r"(?P<path>.+):(?P<line>[1-9]\d{0,8})")
FOUND: Final = re.compile(r"(?:^|: )(?P<rule>[\w.-]+) in (?P<path>(?!\d+:)[^:]+):(?P<line>[1-9]\d{0,8})(?: \(commit (?P<commit>[0-9a-f]{7,40})\))?(?=$| and \d+ more| \()")
"""One finding of scripts/findings.py."""


def _of_rules(row: Json) -> Iterator[NamedPlace]:
    rules = (rule for part in row["quality_parts"].values() if isinstance(part, dict) for rule in part.get("rules") or () if isinstance(rule, dict))
    for rule in rules:
        for place in rule.get("places") or ():
            found = PLACE.fullmatch(str(place))
            if found:
                yield NamedPlace(found["path"], int(found["line"]), str(rule.get("name", "")))


def _of_marks(row: Json) -> Iterator[NamedPlace]:
    for mark in row["marks"]:
        for piece in mark["detail"].split("; "):
            found = FOUND.search(piece)
            if found:
                yield NamedPlace(found["path"], int(found["line"]), found["rule"], found["commit"] or "")


def places_of(row: Json) -> tuple[NamedPlace, ...]:
    """Each once, in the order the check told them."""
    return tuple(dict.fromkeys((*_of_rules(row), *_of_marks(row))))
