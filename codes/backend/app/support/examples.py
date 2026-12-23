"""What each address answers, asked of the app itself: resources/api/examples.json, written by `make api-examples`."""

from __future__ import annotations

from typing import Final

from app.contracts import Json
from app.settings import RESOURCES
from app.support.reading import READER

FILE: Final = RESOURCES / "api" / "examples.json"
NO_BODY: Final = None
"""An answer without a body, or one that is no text."""
ANYWHERE: Final = "anywhere"
"""Where the file keeps the answers every address can give."""


def examples() -> dict[str, list[Json]]:
    """By the key of the address, in the order they are shown."""
    return READER.json(FILE)
