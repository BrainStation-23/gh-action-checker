"""How each language is written: resources/config/langs.yml."""

from __future__ import annotations

from typing import Final

from app.contracts import Json
from app.enums import Lang
from app.settings import RESOURCES
from app.support.reading import READER, until_changed

FILE: Final = RESOURCES / "config" / "langs.yml"
OURS: Final = "0123456789"


@until_changed
def language(lang: Lang) -> Json:
    """One language; empty when the file does not say, so that its texts still stand."""
    told = READER.yaml(FILE).get(lang)
    return told if isinstance(told, dict) else {}


@until_changed
def _figures(lang: Lang) -> dict[str, str]:
    own = str(language(lang).get("digits", OURS))
    return dict(zip(OURS, own, strict=True)) if len(own) == len(OURS) else {}


def numerals(lang: Lang, text: str) -> str:
    """The digits of a text, written the way of the language."""
    return text.translate(str.maketrans(_figures(lang)))
