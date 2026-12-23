"""How a project is named everywhere: its number in the module, then its name in a bracket."""

from __future__ import annotations

import re
from collections.abc import Callable
from typing import Final

from app.contracts import Json

LEVEL: Final = re.compile(r"^[^:]+:\s*")
REST: Final = re.compile(r" \(| with |, ")
LAST: Final = 10_000
NUMBER: Final = re.compile(r"\d+")


def by_week(module: Json) -> tuple[int, str, str]:
    """Week 10 comes after Week 2, and a module without a number after both."""
    week = str(module.get("week", ""))
    number = NUMBER.search(week)
    return int(number[0]) if number else LAST, week, str(module.get("title", ""))


def short_title(title: str) -> str:
    """ "Level 1: Leave, with a calendar" is "Leave"."""
    return REST.split(LEVEL.sub("", title), maxsplit=1)[0] or title


def project_name(say: Callable[..., str], module: Json, key: str) -> str:
    """ "Project 1 (Leave)". A project the module does not list has no number."""
    titles = module["projects"]
    title = short_title(str(titles.get(key, key)))
    if key not in titles:
        return title
    return say("project.n", n=list(titles).index(key) + 1, name=title)
