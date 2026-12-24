"""The technologies the pages can name, with their logos: resources/config/tech.yml."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import Final

from app.contracts import Json
from app.enums import Lang, TechKind
from app.settings import RESOURCES
from app.support.reading import READER, until_changed

FILE: Final = RESOURCES / "config" / "tech.yml"
PLAIN: Final = "cube"


@until_changed
def tech_file() -> Json:
    return READER.yaml(FILE)


@until_changed
def catalogue(lang: Lang) -> Mapping[str, Json]:
    """Every technology by its key, in the order of the kinds."""
    order = list(TechKind)

    def shown(entry: tuple[str, Json]) -> tuple[str, Json]:
        key, one = entry
        return key, {**_names(one, lang), "kind": TechKind(one["kind"]), "icon": _icon(key, one), **_order(one)}

    known = READER.each(FILE, list(tech_file().get("tech", {}).items()), shown)
    return dict(sorted(known, key=lambda pair: order.index(pair[1]["kind"])))


def used(modules: Iterable[Json], built: Mapping[str, list[Json]]) -> set[str]:
    """The stacks that were checked, and all the repos are built with."""
    checked = {part["stack"] for module in modules for learner in module["learners"] for part in learner.get("stacks", [])}
    return checked | {one["key"] for found in built.values() for one in found}


def looks(keys: Iterable[str], lang: Lang) -> dict[str, Json]:
    """How each of these is shown. One nobody listed keeps its own name."""
    wanted, known = set(keys), catalogue(lang)
    unlisted = sorted(wanted - known.keys())
    return {key: one for key, one in known.items() if key in wanted} | {key: _unlisted(key) for key in unlisted}


def _unlisted(key: str) -> Json:
    return {"name": key.capitalize(), "also": key, "kind": TechKind.FRAMEWORK, "icon": PLAIN}


def _names(one: Json, lang: Lang) -> Json:
    """The name in this language and in the others, so typing any of them finds it."""
    names = {each: str(one.get(each, one["name"])) for each in Lang}
    return {"name": names[lang], "also": " ".join(dict.fromkeys(name for each, name in names.items() if each is not lang))}


def _order(one: Json) -> Json:
    """Whether it comes after the others, and the plainer one it stands on."""
    return {name: one[name] for name in ("late", "over") if one.get(name)}


def _icon(key: str, one: Json) -> str:
    folder = "logos/mono" if one.get("mono") else "logos"
    return str(one.get("icon") or f"/{folder}/{key}.svg")
