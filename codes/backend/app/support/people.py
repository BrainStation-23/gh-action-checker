"""How a learner's name is shown."""

from __future__ import annotations

import re
from typing import Final

WITH_ID: Final = re.compile(r"(?P<named>.*?\([^)]+\))\s*(?P<rest>\S.*)")
LETTERS: Final = re.compile(r"[\W_]+")


def _plain(text: str) -> str:
    return LETTERS.sub("", text).lower()


def person(name: str, repo: str) -> str:
    """ "Name (ID) shop-app" of acme/shop-app is "Name (ID)": the repo's own name is not part of a person's."""
    found = WITH_ID.fullmatch(name)
    return found["named"] if found and _plain(found["rest"]) in _plain(repo) else name
