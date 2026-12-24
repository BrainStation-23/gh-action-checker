"""Who made the commits: one row for each person, whatever names and addresses they wrote with."""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Final

from app.contracts import Json

if TYPE_CHECKING:
    from app.modules.activity.history import Commit

BESIDE: Final = re.compile(r"^[^\S\n]*co-authored-by:[^\S\n]*(.*?)[^\S\n]*<([^<>\n]*)>", re.IGNORECASE | re.MULTILINE)
HIDDEN: Final = re.compile(r"(?:\d+\+)?([^@]+)@users\.noreply\.[\w.-]+")
"""An address a code host gives out so the real one stays private. It holds the login."""
ANYBODY: Final = re.compile(r"@(?:[^.]+|(?:.+\.)?(?:example\.\w+|local|localdomain|invalid|test))$")
"""An address git or a guide made up: two people may well have the same one."""


@dataclass(frozen=True, slots=True)
class PeopleRules:
    most: int
    bots: re.Pattern[str]
    is_tool: Callable[[str], bool]


@dataclass(slots=True)
class _Person:
    names: Counter[str] = field(default_factory=Counter)
    commits: int = 0
    added: int = 0
    removed: int = 0
    part: float = 0.0
    last: str = ""


class _Known:
    """Names and addresses that belong together, each group under one of its own."""

    def __init__(self) -> None:
        self._above: dict[str, str] = {}

    def of(self, sign: str) -> str:
        while (above := self._above.setdefault(sign, sign)) != sign:
            self._above[sign] = self._above[above]
            sign = above
        return sign

    def join(self, signs: Sequence[str]) -> None:
        first, *rest = map(self.of, signs)
        for one in rest:
            self._above[one] = first


def _signs(name: str, email: str) -> list[str]:
    """What tells a person: the name, the address unless anybody may have it, and the login a private address holds."""
    called, address = " ".join(name.casefold().split()), email.casefold()
    login = HIDDEN.fullmatch(address)
    own = [f"<{address}>"] if "@" in address and not ANYBODY.search(address) else []
    return list(dict.fromkeys([called, *own, *([login[1]] if login else [])]))


def _crew(commit: Commit, rules: PeopleRules) -> list[tuple[str, str]]:
    """The author and everyone named beside them. An AI tool that signed is no person."""
    beside = ((name, email) for name, email in BESIDE.findall(commit.message) if not rules.is_tool(f"{name} <{email}>"))
    return [(name or email.partition("@")[0], email) for name, email in ((commit.author, commit.email), *beside) if not rules.bots.search(f"{name} <{email}>")]


def contributors(commits: Sequence[Commit], lines: Iterable[tuple[int, int]], rules: PeopleRules) -> Json:
    """Everyone, the largest share first. People who made a commit together have it in equal parts; a merge is no share."""
    crews = [_crew(commit, rules) for commit in commits]
    known = _Known()
    for name, email in dict.fromkeys(one for crew in crews for one in crew):
        known.join(_signs(name, email))
    found: dict[str, _Person] = {}
    for commit, crew, (added, removed) in zip(commits, crews, lines, strict=True):
        together = {known.of(_signs(name, email)[0]): name for name, email in crew}
        for sign, name in together.items():
            person = found.setdefault(sign, _Person())
            person.names[name] += 1
            person.commits += 1
            person.added += added
            person.removed += removed
            person.part += 0 if commit.merge else 1 / len(together)
            person.last = max(person.last, commit.written.date().isoformat())
    whole = sum(person.part for person in found.values()) or 1
    ranked = sorted(found.values(), key=lambda one: (-one.part, -one.commits, one.names.most_common(1)[0][0].casefold()))
    return {"peopleCount": len(ranked), "people": [_row(person, whole) for person in ranked[: rules.most]]}


def _row(person: _Person, whole: float) -> Json:
    name = person.names.most_common(1)[0][0]
    return {"name": name, "commits": person.commits, "share": round(person.part / whole, 4), "added": person.added, "removed": person.removed, "last": person.last}
