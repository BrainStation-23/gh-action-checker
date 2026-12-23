"""How a project is named everywhere: its number in the module, then its name in a bracket."""

from __future__ import annotations

import re
from collections.abc import Callable
from typing import Final

from app.contracts import Json

LEVEL: Final = re.compile(r"^[^:]+:\s*")
REST: Final = re.compile(r" \(| with |, ")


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
