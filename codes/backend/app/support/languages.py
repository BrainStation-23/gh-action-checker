"""How the languages of the code are shown, by the name the counts and the code host give them."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Final

from app.contracts import Json
from app.enums import Lang
from app.settings import RESOURCES
from app.support.answers import look, words
from app.support.reading import READER, until_changed
from app.support.tech import catalogue

RULES: Final = RESOURCES / "config" / "activity.yml"
PLAIN: Final = "code"


@until_changed
def languages(lang: Lang) -> Mapping[str, Json]:
    """A name and an icon for each. One that is also a technology takes both from tech.yml."""
    rules = READER.yaml(RULES)
    pictures, said = look()["icons"]["languages"], words(f"{lang}.text")
    keys = {one["name"]: key for key, one in catalogue(Lang.EN).items()}
    tables = [rules.get(part, {}) for part in ("languages", "names")]
    counted = READER.each(RULES, [entry for table in tables for entry in table.values()], lambda entry: str(entry[0]))

    def shown(name: str) -> Json:
        tech = catalogue(lang).get(keys.get(name, ""), {})
        return {"name": tech.get("name") or said.get(name, name), "icon": pictures.get(name) or tech.get("icon", PLAIN)}

    return {name: shown(name) for name in sorted({*counted, *pictures})}
