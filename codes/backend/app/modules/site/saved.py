"""The saved results and the guide, module by module: what is broken in one module or about one learner stays there.

The functions of scripts/ do the reading. They get this app's reader, which keeps the last good version of a file and names
a broken one; the scripts themselves, and the check on the code host, stay as they are.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import replace
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Final

import config
import scoring
import site_data
import submissions
from submissions import Module, read_modules

from app.contracts import Json
from app.enums import FaultKind, Instead, Lang, PartShare, Status
from app.settings import ROOT
from app.support.people import person
from app.support.projects import by_week
from app.support.reading import READER, Broken, until_changed, whole
from app.support.said import told
from app.support.tech import used

ROW: Final[Json] = {
    "repo": "",
    "commit": "",
    "branch": "",
    "folder": "",
    "project": "",
    "level": "",
    "track": "",
    "stacks": [],
    "passed": False,
    "needs": [],
    "should": [],
    "earned": 0,
    "total": 0,
    "percent": 0,
    "band": "",
    "checks": {},
    "quality_parts": {},
}
"""What a learner's results are filled up with. The id, the name and the marks have to be there."""
MARK: Final[Json] = {"key": "", "status": Status.MISSING.value, "share": 0, "earned": 0, "marks": 0, "detail": ""}
MARKING: Final[Json] = {"pass": 0, "items": [], "categories": {}, "bands": [], "statuses": {}, "partial": PartShare.RATIO.value}
GUIDE: Final[Json] = {"title": "", "lede": "", "path": [], "rules": {}, "links": [], "paper": {}, "modules": [], "docs": {}}
PAPER: Final[Json] = {"title": "", "lede": "", "instructions": [], "words": []}
KINDS: Final[Mapping[str, Mapping[str, type]]] = {
    "module.yml": {"projects": dict, "env": dict, "scoring": dict},
    "submissions.yml": {"submissions": list},
    "guide.yml": {"docs": list, "links": list, "path": list, "rules": dict, "paper": dict, "stories": list, "common": list, "words": list},
}
"""What the parts of these files have to be."""


NOBODY: Final = Module(key="", title="", week="", active=True, projects={}, env={}, path=ROOT)
NEEDED: Final = "LOCK_ZONE"


def _entry(entry: Json) -> Json:
    """A learner's line in submissions.yml. Raises when the checker could not read it."""
    submissions.entry_of(entry, NOBODY, {}, set())
    return entry


def _yaml(path: Path) -> Json:
    """Without a part that is something else than it has to be."""
    data = READER.yaml(path)
    for part, kind in KINDS.get(path.name, {}).items():
        if data.get(part) is not None and not isinstance(data[part], kind):
            READER.blame(path, FaultKind.SHAPE, error=TypeError(part))
            del data[part]
    if data.get("submissions"):
        data["submissions"] = READER.each(path, data["submissions"], _entry)
    return data


def _conf(text: str) -> Json:
    """settings.conf. One that was cut short lacks what the checker cannot do without."""
    values: Json = {**config.parse_env(text)}
    if NEEDED not in values:
        raise Broken(FaultKind.SHAPE)
    return values


def _settings(overrides: dict[str, object] | None = None) -> tuple[config.Settings, list[str]]:
    """config.load, with the last known value of a setting that the file has lost."""
    found, unknown = config.load(overrides)
    known = {NEEDED: "", **READER.read(config.DEFAULTS, _conf)}
    return config.Settings({**known, **found}), [name for name in unknown if name not in known]


def _doc(root: Path, path: str, level: str = "") -> dict[str, str] | None:
    """site_data's own, for a text with letters nobody can read in it."""
    text = READER.text(root / path)
    if text is None:
        return None
    return {"path": path, "text": text.replace(f" ({level})", "", 1) if level else text}


def _item(entry: Json) -> Json:
    return {**entry, "key": str(entry["key"])}


@until_changed
def _marking() -> Json:
    path = ROOT / "config" / "scoring.yml"
    data = whole(READER.yaml(path), MARKING)
    return {**data, "items": READER.each(path, data["items"], _item)}


LENT: Final[Sequence[tuple[object, str, Callable[..., object]]]] = (
    (submissions, "_yaml", _yaml),
    (submissions, "load", _settings),
    (site_data, "_yaml", _yaml),
    (site_data, "_read", READER.json),
    (site_data, "_doc", _doc),
    (scoring, "_base", _marking),
)


def lend_reader() -> None:
    for script, name, reads in LENT:
        setattr(script, name, reads)


def _row(entry: Json) -> Json:
    """A learner with everything the pages draw. Raises when nobody could tell who it is, or when a part does not fit."""
    if not all(isinstance(entry[key], str) and entry[key] for key in ("id", "name")) or not isinstance(entry["marks"], list):
        raise TypeError("no id, name or marks")
    row = {**whole(entry, ROW), "marks": [whole(mark, MARK) for mark in entry["marks"]]}
    alone = [{"learners": [row]}]
    told(alone, Lang.EN)
    used(alone, {})
    return {**row, "name": person(row["name"], row["repo"])}


def _judged(row: Json, rules: Json) -> Json:
    """With the pass decision and the band of the rules as they are now: they change without a new check. The marks stay, and
    marks given for an item the rules no longer have keep the decision made with them until they are counted again."""
    if not {mark["key"] for mark in row["marks"]} <= {item["key"] for item in rules["items"]}:
        return row
    now = scoring.summarize(scoring.saved_marks(row["marks"], rules), rules)
    return {**row, "passed": now.passed, "needs": now.needs, "should": now.should, "band": now.band}


def _updated(folder: Path, learner: str, counted: str) -> str:
    """When this learner's result last changed. A run writes only the results it checked again, so an older file kept its
    result in the newest run. In a fresh copy every file is new, and the time the marks were counted is the nearest known."""
    try:
        written = datetime.fromtimestamp((folder / "results" / f"{learner}.json").stat().st_mtime, UTC)
        return min(written, datetime.fromisoformat(counted)).isoformat(timespec="seconds")
    except (OSError, TypeError, ValueError):
        return counted


def _marked(scoring: Json) -> Json:
    """Without the lines and bands that lack what every page needs of them."""

    def fits(one: object, *keys: str) -> bool:
        return isinstance(one, dict) and all(key in one for key in keys)

    return {
        **scoring,
        "items": [item for item in scoring["items"] if fits(item, "key", "title", "marks")],
        "bands": [band for band in scoring["bands"] if fits(band, "title", "min")],
    }


def _shown_order(module: Json) -> tuple[bool, tuple[int, str, str]]:
    """The running modules first, each week by week."""
    return not module.get("active"), by_week(module)


class Saved:
    """The modules as they are now, and for a broken one as they were."""

    def __init__(self) -> None:
        lend_reader()
        self._results: Mapping[str, Json] = {}
        self._guide = GUIDE

    def read(self) -> tuple[list[Json], Json]:
        """The checked modules with their learners, and the guide of every module."""
        modules = [_with_fitting_marks(module) for module in read_modules()]
        found = {module.key: self._results_of(module) for module in modules}
        self._results = {key: data for key, data in found.items() if data}
        self._guide = self._guide_of(modules)
        return sorted(self._results.values(), key=_shown_order), self._guide

    def _results_of(self, module: Module) -> Json:
        """Nothing for a module that was never checked."""
        path, before = module.path / "site.json", self._results.get(module.key, {})
        data = READER.json(path)
        if data and not isinstance(data.get("learners"), list):
            READER.blame(path, FaultKind.SHAPE, error=TypeError("learners"), instead=_instead(before))
            return before
        if not data:
            return {}
        known = {row["id"]: row for row in before.get("learners", [])}
        rules = scoring.rules(module.scoring)
        usual: Json = {
            "key": module.key,
            "title": module.title,
            "week": module.week,
            "active": module.active,
            "projects": module.projects,
            "levels": module.levels,
            "scoring": site_data._rules(rules),
            "updated": "",
            "run": "",
        }
        found = {**whole(data, usual), "active": module.active}
        rows = READER.each(path, data["learners"], _row, lambda entry: known.get(_id(entry)))
        learners = [{**_judged(row, rules), "updated": _updated(module.path, row["id"], found["updated"])} for row in rows]
        return {**found, "scoring": _marked(whole(usual["scoring"], MARKING)), "learners": learners}

    def _guide_of(self, modules: list[Module]) -> Json:
        """A guide that cannot be put together stays as it was, and costs nobody the results."""
        try:
            guide = whole(site_data._guide(modules, ROOT), GUIDE)
        except Exception as error:
            READER.blame(ROOT / "config" / "guide.yml", FaultKind.SHAPE, error=error, instead=_instead(self._guide["modules"]))
            return self._guide
        return {**guide, "paper": whole(guide["paper"], PAPER)}


def _with_fitting_marks(module: Module) -> Module:
    """Without its own way of marking when that does not fit."""
    try:
        site_data._rules(scoring.rules(module.scoring))
    except Exception as error:
        READER.blame(module.path / "module.yml", FaultKind.SHAPE, error=error)
        return replace(module, scoring={})
    return module


def _instead(before: object) -> Instead:
    return Instead.LAST if before else Instead.LEFT


def _id(entry: Any) -> str:
    return str(entry.get("id")) if isinstance(entry, dict) else ""
