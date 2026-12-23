"""How a learner's name is shown."""

from __future__ import annotations

import re
from typing import Final

WITH_ID: Final = re.compile(r"(?P<named>[^(]*\([^)]+\))\s*(?P<rest>\S.*)")
LETTERS: Final = re.compile(r"[\W_]+")
"""What a repo is called and a person is not: "shop-app"."""
SLUG: Final = re.compile(r"[a-z0-9]+(?:[-_./][a-z0-9]+)+")


def _plain(text: str) -> str:
    return LETTERS.sub("", text).lower()


def person(name: str, repo: str) -> str:
    """ "Name (ID) shop-app" is "Name (ID)": the name of a repo, this one's or an older one's, is not part of a person's."""
    found = WITH_ID.fullmatch(name)
    if not found:
        return name
    rest = found["rest"]
    return found["named"] if SLUG.fullmatch(rest) or _plain(rest) in _plain(repo) else name
