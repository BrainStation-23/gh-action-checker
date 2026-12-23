"""Replies made once and kept, and texts replaced by their translation."""

from __future__ import annotations

import copy
import gzip
import hashlib
import json
import re
from typing import Any, Final

from app.contracts import Answer, Json
from app.enums import Lang
from app.settings import RESOURCES, Settings
from app.support.reading import READER, nothing, until_changed, whole


@until_changed
def words(name: str) -> dict[str, str]:
    """The texts of resources/lang/<name>.json."""
    said = READER.json(RESOURCES / "lang" / f"{name}.json")
    return {key: text for key, text in said.items() if isinstance(text, str)}


NAMED: Final = re.compile(r"\{(app|host|ci)\}(?:-(এর|এ|কে))?")
ENDINGS: Final = {"এর": ("ের", "র"), "এ": ("ে", "তে"), "কে": ("কে", "কে")}
"""How a Bangla ending joins a Bangla name: after a consonant, and after a vowel."""
VOWEL: Final = re.compile(r"[\u0985-\u0994\u09be-\u09cc]$")


class Texts:
    """The words of a language with the names of this site in them: {app}, {host} and what the host calls its runs, {ci}."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def __call__(self, lang: Lang) -> dict[str, str]:
        """A text the language does not have is there in English, and one that is missing there in Bangla."""
        names, said = self.names(lang), {**words(Lang.BN), **words(Lang.EN), **words(lang)}
        return {key: NAMED.sub(lambda found: _ended(names[found[1]], found[2]), text) for key, text in said.items()}

    def names(self, lang: Lang) -> dict[str, str]:
        host, runs = self._settings.code_host.named(lang)
        return {"app": self._settings.app_name or str(look()["name"].get(lang, "")), "host": host, "ci": runs}


def _ended(name: str, ending: str | None) -> str:
    if not ending or not name:
        return name
    joins = "\u0980" <= name[-1] <= "\u09ff"
    return name + ENDINGS[ending][bool(VOWEL.search(name))] if joins else f"{name}-{ending}"


PLAIN_ICONS: Final[Json] = {"items": {}, "categories": {}, "kinds": {}, "languages": {}, "events": {}, "parts": []}
PLAIN_LOOK: Final[Json] = {
    "icons": PLAIN_ICONS,
    "name": {},
    "repo": "",
    "instructions": [],
    "spread": [0],
    "flow": {"stages": [], "optional": [], "after": {}, "icons": {}, "checks": {}},
    "facts": {},
    "learner": {},
    "footer": [],
}
"""What is left of site.yml when a part of it is missing."""


@until_changed
def _look() -> Json:
    data = whole(READER.yaml(RESOURCES / "config" / "site.yml"), PLAIN_LOOK)
    return {**data, "icons": whole(data["icons"], PLAIN_ICONS)}


def look() -> Json:
    """site.yml: how the pages draw the data. Whoever asks may change it."""
    return copy.deepcopy(_look())


BENGALI: Final = str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯")


def numerals(lang: Lang, text: str) -> str:
    """The digits of a text, written the way of the language."""
    return text.translate(BENGALI) if lang is Lang.BN else text


def _written(data: Any) -> str:
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def pack(data: Any) -> Answer:
    """No browser reads NaN or half a letter, so neither gets out."""
    try:
        text = _written(data)
    except ValueError:
        text = _written(json.loads(json.dumps(data), parse_constant=nothing))
    body = text.encode(errors="replace")
    return Answer(f'"{hashlib.sha1(body, usedforsecurity=False).hexdigest()[:20]}"', body, gzip.compress(body, 6))


KEYS: Final = frozenset({"key", "only", "except", "aliases", "icon", "href"})
"""What holds names to look things up by. They stay as they are while the name on the page is translated."""


def translate[Value](value: Value, words: dict[str, str]) -> Value:
    return _translated(value, words)  # type: ignore[no-any-return]


def named(data: Json, lang: Lang) -> Json:
    """The counts with their AI tools and model makers named in a language. What people wrote stays as it is."""
    parts: Json = {key: data[key] for key in ("tools", "makers") if key in data}
    return {**data, **translate(parts, words(f"{lang}.text"))}


def _translated(value: Any, words: dict[str, str]) -> Any:
    if isinstance(value, str):
        return words.get(value.strip(), value)
    if isinstance(value, list):
        return [_translated(item, words) for item in value]
    if isinstance(value, dict):
        return {key: item if key in KEYS else _translated(item, words) for key, item in value.items()}
    return value
