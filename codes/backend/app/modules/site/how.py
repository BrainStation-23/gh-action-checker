"""How a run works, as the page of that name draws it: what each stop does, with which tool, and the marks it decides.

The parts are in resources/config/how.yml. The limits, tool versions and marks in them come from the checker's own
settings and scoring, so the page never says a number that is not in force.
"""

from __future__ import annotations

import re
from typing import Any, Final

import config

from app.contracts import Json
from app.settings import RESOURCES
from app.support.answers import translate
from app.support.reading import READER
from app.support.schedule import schedule

SETTING: Final = re.compile(r"\{([A-Z][A-Z_]*)\}")
LAYERS: Final = ("learner", "module", "repo", "conf")
EMPTY: Final[Json] = {"title": "", "what": "", "steps": [], "facts": [], "minutes": None, "gets": "", "gives": "", "who": ["", ""]}


def _settings() -> dict[str, str]:
    values, _ = config.load()
    return {**values, "CRON": schedule()}


def _named(text: str, names: dict[str, str]) -> str:
    """The names of this site in a text: {app}, {host} and {ci}, and their icons."""
    for key, name in names.items():
        text = text.replace(f"{{{key}}}", name)
    return text


def _part(part: Json, settings: dict[str, str], marks: dict[str, float]) -> Json:
    run = SETTING.sub(lambda name: settings.get(name[1], name[0]), part.get("run", ""))
    limits = {name: float(settings.get(key) or 0) for name, key in part.get("limits", {}).items()}
    items = {key: marks[key] for key in part.get("items", ()) if key in marks}
    return {**part, "run": run, "limits": limits, "items": items}


def _filled(value: Any, names: dict[str, str]) -> Any:
    if isinstance(value, str):
        return _named(value, names)
    if isinstance(value, list):
        return [_filled(one, names) for one in value]
    if isinstance(value, dict):
        return {key: _filled(one, names) for key, one in value.items()}
    return value


def _drawn() -> Json:
    return READER.yaml(RESOURCES / "config" / "how.yml")


def layers() -> Json:
    """The example of the four layers of settings; what everyone gets is read from the settings themselves."""
    example = _drawn().get("layers", {})
    setting = example.get("setting", "")
    says = {**dict.fromkeys(LAYERS, ""), **example.get("says", {}), "conf": _settings().get(setting, "")}
    return {"setting": setting, "says": {layer: str(value) for layer, value in says.items()}}


def stops_with_parts(stops: dict[str, Json], scoring: Json, texts: dict[str, str], names: dict[str, str]) -> dict[str, Json]:
    """The stops of config/site/how-it-works.json and those only this site has, each with its parts. A text is put into
    the language before the names are, so its translation is found."""
    settings = _settings()
    marks = {item["key"]: item["marks"] for item in scoring["items"]}
    drawn = _drawn().get("stops", {})
    whole = {
        key: {**EMPTY, **stops.get(key, {}), **stop, "parts": [_part(part, settings, marks) for part in stop.get("parts", ())]}
        for key in (*stops, *(key for key in drawn if key not in stops))
        for stop in (drawn.get(key, {}),)
    }
    filled: dict[str, Json] = _filled(translate(whole, texts), names)
    return filled
