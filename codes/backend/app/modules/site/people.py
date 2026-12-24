"""The words that tell who a person is. While names are hidden, a page blurs every text that holds one."""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping
from typing import Final

LEAST: Final = 3
"""A shorter word, like "Md", tells nobody."""
BETWEEN: Final = re.compile(r"[^\w\u0980-\u09ff]+|_")
CALLED: Final = re.compile(r"[^()]*(?:\([^()]*\))?")
"""A name with its code; what stands behind the code is about the work."""


def _pieces(text: str) -> set[str]:
    return {word for word in BETWEEN.split(text.lower()) if len(word) >= LEAST and not word.isdecimal()}


def person_words(names: Iterable[str], repos: Iterable[str], own: str, texts: Mapping[str, str]) -> list[str]:
    """Each part of a name, and the account and the repo as they are written. A word the site uses itself tells nobody."""
    spoken = {own.partition("/")[0].lower()}.union(*(_pieces(text) for text in texts.values()))
    told = set[str]().union(*(_pieces(found[0]) for name in names if (found := CALLED.match(name))))
    whole = {part.lower() for repo in repos for part in repo.split("/") if len(part) >= LEAST}
    return sorted((told | whole) - spoken)
