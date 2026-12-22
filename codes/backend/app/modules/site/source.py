"""Everything the pages show, read from the repo's own files when it is asked for.

The functions of scripts/ do the reading, so the app and the check run can never disagree. An answer is kept until one
of its files changes. A text in resources/lang/<lang>.text.json replaces the same English text; a text that is new or
was edited has no match there and shows in English until its translation is added.
"""

from __future__ import annotations

import hashlib
import re
import threading
from collections.abc import Callable, Mapping
from typing import Final

import scoring
import site_data
import yaml
from submissions import read_modules

from app.contracts import ActivitySource, Answer, Json, RepoRef
from app.enums import Lang, PageName
from app.settings import RESOURCES, ROOT
from app.support.answers import pack, read_json, translate

WATCHED: Final = (
    "codes/backend/resources/**/*",
    "config/**/*",
    "modules/*/*.json",
    "modules/*/*.yml",
    "modules/*/projects/*/brief.md",
    "modules/*/reports/*.md",
    "starter/*.md",
    "*.md",
)
REPORT: Final = re.compile(r"report/([\w-]+)/([\w-]+)")
MINUTES: Final = re.compile(r"(\d+) minutes")
AS_WRITTEN: Final = frozenset({PageName.LANG, PageName.ACTIVITY})


def _files_version() -> str:
    seen = hashlib.sha1(usedforsecurity=False)
    for pattern in WATCHED:
        for path in sorted(ROOT.glob(pattern)):
            stat = path.stat()
            seen.update(f"{path}:{stat.st_mtime_ns}:{stat.st_size}\n".encode())
    return seen.hexdigest()[:16]


def _by_week(module: Json) -> tuple[bool, str, str]:
    return (not module.get("active"), str(module.get("week", "")), str(module.get("title", "")))


def _words(name: str) -> Json:
    return read_json(RESOURCES / "lang" / f"{name}.json")


class Source:
    """The current state of the files, with one ready answer per page and language."""

    def __init__(self, activity: ActivitySource | None) -> None:
        self._activity = activity
        self._lock = threading.Lock()
        self._files = ""
        self._version = ""
        self._answers: dict[tuple[str, Lang], Answer | None] = {}
        self._guide: Json = {}
        self._modules: list[Json] = []
        self._pages: Mapping[str, Callable[[Lang], Json | None]] = {
            PageName.SITE: lambda _: self._site(),
            PageName.RESULTS: lambda _: {"modules": self._modules},
            PageName.HOW: lambda _: self._how(),
            PageName.GUIDE: lambda _: {key: value for key, value in self._guide.items() if key != "docs"},
            PageName.LANG: lambda lang: _words(lang),
            PageName.ACTIVITY: lambda _: self._activity.report() if self._activity else None,
        }

    def answer(self, name: str, lang: Lang) -> Answer | None:
        with self._lock:
            self._refresh()
            key = (name, lang)
            if key not in self._answers:
                self._answers[key] = self._build(name, lang)
            return self._answers[key]

    def warm(self) -> None:
        """Reads the files once, so the repos are followed before anyone asks."""
        with self._lock:
            self._refresh()

    def _refresh(self) -> None:
        files = _files_version()
        if files != self._files:
            self._load()
            self._files = files
        version = f"{files}-{self._activity.revision}" if self._activity else files
        if version == self._version:
            return
        self._answers = {}
        self._version = version

    def _load(self) -> None:
        scoring._base.cache_clear()
        modules = read_modules()
        saved = [site_data._read(module.path / "site.json") for module in modules]
        self._modules = sorted([data for data in saved if data], key=_by_week)
        self._guide = site_data._guide(modules, ROOT)
        if self._activity:
            rows = [row for module in self._modules for row in module["learners"]]
            self._activity.follow([RepoRef(row["id"], row["repo"], row["commit"]) for row in rows])

    def _build(self, name: str, lang: Lang) -> Answer | None:
        build = self._pages.get(name)
        data = build(lang) if build else self._doc(name)
        if data is None:
            return None
        return pack(data if name in AS_WRITTEN else translate(data, _words(f"{lang}.text")))

    def _site(self) -> Json:
        latest = max(self._modules, key=lambda module: str(module.get("updated", "")), default={})
        look: Json = yaml.safe_load((RESOURCES / "config" / "site.yml").read_text(encoding="utf-8"))
        docs = self._guide["docs"]
        return {
            "version": self._version,
            "updated": latest.get("updated", ""),
            "run": latest.get("run", ""),
            "learners": sum(len(module["learners"]) for module in self._modules),
            "activity": self._activity is not None,
            "terms": site_data._read(ROOT / "config" / "site" / "glossary.json").get("terms", []),
            "footer": [key for key in look.pop("footer") if key in docs],
            **look,
        }

    def _how(self) -> Json:
        stops = site_data._read(ROOT / "config" / "site" / "how-it-works.json").get("stops", {})
        for stop in stops.values():
            limits = [MINUTES.fullmatch(value) for _, value in stop["facts"] if isinstance(value, str)]
            stop["minutes"] = next((int(found.group(1)) for found in limits if found), None)
        return {"stops": stops, "scoring": site_data._rules(scoring.rules())}

    def _doc(self, name: str) -> Json | None:
        if name in self._guide["docs"]:
            return self._with_links(self._guide["docs"][name])
        found = REPORT.fullmatch(name)
        if not found:
            return None
        module, learner = found.groups()
        known = any(one["key"] == module and any(row["id"] == learner for row in one["learners"]) for one in self._modules)
        path = f"modules/{module}/reports/{learner}.md"
        if not known or not (ROOT / path).is_file():
            return None
        return self._with_links({"path": path, "text": (ROOT / path).read_text(encoding="utf-8")})

    def _with_links(self, doc: Json) -> Json:
        return {**doc, "docs": {item["path"]: key for key, item in self._guide["docs"].items()}}
