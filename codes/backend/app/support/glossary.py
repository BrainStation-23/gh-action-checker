"""What the words on the pages mean: resources/config/glossary.yml, added to the terms the old site shares."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import Final

from app.contracts import Json
from app.enums import Lang
from app.settings import RESOURCES
from app.support.answers import look
from app.support.reading import READER, until_changed, whole
from app.support.tech import catalogue

FILE: Final = RESOURCES / "config" / "glossary.yml"
TOOLS: Final = RESOURCES / "config" / "ai-tools.yml"
SIDE: Final = {Lang.EN: 0, Lang.BN: 1}


def _named(lines: Json, names: Mapping[str, Json], kinds: Json, side: int) -> list[Json]:
    """What has no name in its own file is not on the pages, so it needs no line here."""

    def line(entry: tuple[str, list[str]]) -> Json:
        key, text = entry
        about = names.get(key)
        if not about:
            return {}
        return {"key": key, "term": about["name"], "kind": kinds[about["kind"]][side], "what": text[side], "icon": about["icon"], "quiet": True}

    return list(filter(None, READER.each(FILE, list(lines.items()), line)))


def _terms(terms: Json, kinds: Json, side: int) -> list[Json]:
    icons = look()["icons"]["kinds"]

    def term(entry: tuple[str, Json]) -> Json:
        key, one = entry
        return {
            "key": key,
            "term": one["name"][side],
            "aliases": list(dict.fromkeys([*one["name"], *one.get("also", [])])),
            "kind": kinds[one["kind"]][side],
            "what": one["text"][side],
            "icon": icons.get(one["kind"], "tag"),
            "quiet": bool(one.get("quiet")),
        }

    return READER.each(FILE, list(terms.items()), term)


PARTS: Final[Json] = {"kinds": {}, "tech": {}, "tools": {}, "terms": {}}


@until_changed
def _read(lang: Lang) -> tuple[Mapping[str, Json], tuple[Json, ...]]:
    """The technologies by key, and all the rest."""
    data, side = whole(READER.yaml(FILE), PARTS), SIDE[lang]
    kinds = data["kinds"]
    techs = {one["key"]: one for one in _named(data["tech"], catalogue(lang), kinds, side)}
    tools = _named(data["tools"], whole(READER.yaml(TOOLS), {"tools": {}})["tools"], kinds, side)
    return techs, (*tools, *_terms(data["terms"], kinds, side))


def glossary(lang: Lang, techs: Iterable[str] | None = None) -> list[Json]:
    """Every line. Given some technologies, theirs and no other technology's."""
    known, rest = _read(lang)
    wanted = known if techs is None else [key for key in techs if key in known]
    return [*(known[key] for key in wanted), *rest]
