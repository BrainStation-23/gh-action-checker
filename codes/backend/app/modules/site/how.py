"""How a run works, as the page of that name draws it: what each stop does, with which tool, and the marks it decides.

The parts are in resources/config/how.yml. The limits, tool versions and marks in them come from the checker's own
settings and scoring, so the page never says a number that is not in force.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from typing import Any, Final

import config
from config import ROOT

from app.contracts import Json
from app.enums import SettingLayer
from app.settings import RESOURCES
from app.support.answers import translate
from app.support.reading import READER
from app.support.schedule import schedule

SETTING: Final = re.compile(r"\{([A-Z][A-Z_]*)\}")
EMPTY: Final[Json] = {"title": "", "what": "", "steps": [], "facts": [], "minutes": None, "gets": "", "gives": "", "who": ["", ""]}


def _settings() -> dict[str, str]:
    values, _ = config.load()
    return {**values, "CRON": schedule()}


def _named(text: str, names: dict[str, str]) -> str:
    """The names of this site in a text: {app}, {host} and {ci}, and their icons."""
    for key, name in names.items():
        text = text.replace(f"{{{key}}}", name)
    return text


def _limit(value: str) -> float:
    """The number a setting gives, or how many a list of them holds."""
    try:
        return float(value or 0)
    except ValueError:
        return float(len(value.split(",")))


def _modules() -> list[tuple[str, dict[str, str]]]:
    """The title of each active module and the settings in force there."""
    found = [READER.yaml(path) for path in sorted((ROOT / "modules").glob("[!_]*/module.yml"))]
    active = [module for module in found if module.get("active", True)]
    return [(str(module.get("title", "")), dict(config.load(own if isinstance(own := module.get("env"), dict) else {})[0])) for module in active]


def _limits(key: str, usual: str, modules: Sequence[tuple[str, dict[str, str]]]) -> list[Json]:
    """The number a setting stands at, with the modules it is for where they do not agree."""
    held: dict[float, list[str]] = {}
    for title, settings in modules:
        held.setdefault(_limit(settings.get(key, "")), []).append(title)
    if len(held) < 2:
        return [{"value": next(iter(held), _limit(usual)), "of": []}]
    return [{"value": value, "of": titles} for value, titles in sorted(held.items())]


def _part(part: Json, settings: dict[str, str], marks: dict[str, float], modules: Sequence[tuple[str, dict[str, str]]]) -> Json:
    run = SETTING.sub(lambda name: settings.get(name[1], name[0]), part.get("run") or "")
    limits = {name: _limits(key, settings.get(key, ""), modules) for name, key in (part.get("limits") or {}).items()}
    items = {key: marks[key] for key in part.get("items") or () if key in marks}
    rules = [{"key": kind, "text": text} for rule in part.get("rules") or () for kind, text in rule.items()]
    points = [{"name": name, "text": text} for name, text in (part.get("points") or {}).items()]
    return {**part, "run": run, "limits": limits, "items": items, "rules": rules, "points": points}


def _parts(stop: Json, settings: dict[str, str], marks: dict[str, float], modules: Sequence[tuple[str, dict[str, str]]]) -> list[Json]:
    """A part that `needs` a setting is left out while that is empty, and so is what a file cut in two left of one."""
    whole = [part for part in stop.get("parts") or () if isinstance(part, dict)]
    return [_part(part, settings, marks, modules) for part in whole if settings.get(part.get("needs", ""), "on")]


def _filled(value: Any, names: dict[str, str], settings: dict[str, str]) -> Any:
    if isinstance(value, str):
        said = SETTING.sub(lambda name: ", ".join(settings.get(name[1], name[0]).split(",")), value)
        return _named(said, names)
    if isinstance(value, list):
        return [_filled(one, names, settings) for one in value]
    if isinstance(value, dict):
        return {key: _filled(one, names, settings) for key, one in value.items()}
    return value


def _drawn() -> Json:
    return READER.yaml(RESOURCES / "config" / "how.yml")


def layers() -> Json:
    """The example of the four layers of settings; what everyone gets is read from the settings themselves."""
    example = _drawn().get("layers", {})
    setting = example.get("setting", "")
    says = {**dict.fromkeys(SettingLayer, ""), **example.get("says", {}), SettingLayer.CONF: _settings().get(setting, "")}
    return {"setting": setting, "says": {layer: str(value) for layer, value in says.items()}}


def rooms() -> Json:
    """Which jobs hold a key and which may write, and what else keeps a run safe."""
    drawn = _drawn()
    return {"rooms": drawn.get("rooms") or [], "safe": [[key, sign] for key, sign in (drawn.get("safe") or {}).items()]}


def stops_with_parts(stops: dict[str, Json], scoring: Json, texts: dict[str, str], names: dict[str, str]) -> dict[str, Json]:
    """The stops of config/site/how-it-works.json and those only this site has, each with its parts. A text is put into
    the language before the names and settings are, so its translation is found."""
    settings = _settings()
    modules = _modules()
    marks = {item["key"]: item["marks"] for item in scoring["items"]}
    drawn = _drawn().get("stops", {})
    whole = {
        key: {**EMPTY, **stops.get(key, {}), **stop, "parts": _parts(stop, settings, marks, modules)}
        for key in (*stops, *(key for key in drawn if key not in stops))
        for stop in (drawn.get(key, {}),)
    }
    filled: dict[str, Json] = _filled(translate(whole, texts), names, settings)
    return filled
