"""Everything the pages show, read from the repo's own files when it is asked for.

The functions of scripts/ do the reading, so the app and the check run can never disagree. An answer is kept until one
of its files changes. A text in app/lang/<lang>.text.json replaces the same English text; a text that is new or was
edited has no match there and shows in English until its translation is added.
"""

from __future__ import annotations

import gzip
import hashlib
import json
import re
import sys
import threading
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import yaml

ROOT = Path(__file__).resolve().parent.parent.parent
APP = ROOT / "app"
sys.path.insert(0, str(ROOT / "scripts"))

import scoring  # noqa: E402
import site_data  # noqa: E402
from submissions import read_modules  # noqa: E402

LANGUAGES = ("en", "bn")
WATCHED = (
    "app/site.yml",
    "app/lang/*.json",
    "config/**/*",
    "modules/*/*.json",
    "modules/*/*.yml",
    "modules/*/projects/*/brief.md",
    "modules/*/reports/*.md",
    "starter/*.md",
    "*.md",
)
Json = dict[str, Any]


@dataclass(frozen=True)
class Answer:
    etag: str
    body: bytes
    packed: bytes


def _json(path: Path) -> Json:
    data = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}
    return data if isinstance(data, dict) else {}


def _version() -> str:
    seen = hashlib.sha1(usedforsecurity=False)
    for pattern in WATCHED:
        for path in sorted(ROOT.glob(pattern)):
            stat = path.stat()
            seen.update(f"{path}:{stat.st_mtime_ns}:{stat.st_size}\n".encode())
    return seen.hexdigest()[:16]


def _translate(value: Any, words: dict[str, str]) -> Any:
    if isinstance(value, str):
        return words.get(value.strip(), value)
    if isinstance(value, list):
        return [_translate(item, words) for item in value]
    if isinstance(value, dict):
        return {key: _translate(item, words) for key, item in value.items()}
    return value


def _by_week(module: Json) -> tuple[bool, str, str]:
    return (not module.get("active"), str(module.get("week", "")), str(module.get("title", "")))


class Source:
    """The current state of the files, with one ready answer per page and language."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._version = ""
        self._answers: dict[tuple[str, str], Answer | None] = {}
        self._guide: Json = {}
        self._modules: list[Json] = []

    def answer(self, name: str, lang: str) -> Answer | None:
        with self._lock:
            self._refresh()
            key = (name, lang)
            if key not in self._answers:
                self._answers[key] = self._build(name, lang)
            return self._answers[key]

    def _refresh(self) -> None:
        version = _version()
        if version == self._version:
            return
        scoring._base.cache_clear()  # noqa: SLF001
        modules = read_modules()
        saved = [site_data._read(module.path / "site.json") for module in modules]  # noqa: SLF001
        self._modules = sorted([data for data in saved if data], key=_by_week)
        self._guide = site_data._guide(modules, ROOT)  # noqa: SLF001
        self._answers = {}
        self._version = version

    def _build(self, name: str, lang: str) -> Answer | None:
        pages: dict[str, Callable[[], Json]] = {
            "site": self._site,
            "results": lambda: {"modules": self._modules},
            "how": self._how,
            "guide": lambda: {key: value for key, value in self._guide.items() if key != "docs"},
            "lang": lambda: _json(APP / "lang" / f"{lang}.json"),
        }
        data = pages[name]() if name in pages else self._doc(name)
        if data is None:
            return None
        if name != "lang":
            data = _translate(data, _json(APP / "lang" / f"{lang}.text.json"))
        body = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
        return Answer(f'"{hashlib.sha1(body, usedforsecurity=False).hexdigest()[:20]}"', body, gzip.compress(body, 6))

    def _site(self) -> Json:
        latest = max(self._modules, key=lambda module: str(module.get("updated", "")), default={})
        look = yaml.safe_load((APP / "site.yml").read_text(encoding="utf-8"))
        docs = self._guide["docs"]
        return {
            "version": self._version,
            "updated": latest.get("updated", ""),
            "run": latest.get("run", ""),
            "learners": sum(len(module["learners"]) for module in self._modules),
            "languages": list(LANGUAGES),
            "terms": site_data._read(ROOT / "config" / "site" / "glossary.json").get("terms", []),  # noqa: SLF001
            "footer": [key for key in look.pop("footer") if key in docs],
            **look,
        }

    def _how(self) -> Json:
        stops = site_data._read(ROOT / "config" / "site" / "how-it-works.json").get("stops", {})  # noqa: SLF001
        for stop in stops.values():
            limits = [re.fullmatch(r"(\d+) minutes", value) for _, value in stop["facts"] if isinstance(value, str)]
            stop["minutes"] = next((int(found.group(1)) for found in limits if found), None)
        return {"stops": stops, "scoring": site_data._rules(scoring.rules())}  # noqa: SLF001

    def _doc(self, name: str) -> Json | None:
        if name in self._guide["docs"]:
            return self._with_links(self._guide["docs"][name])
        found = re.fullmatch(r"report/([\w-]+)/([\w-]+)", name)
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
