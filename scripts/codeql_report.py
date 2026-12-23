"""What CodeQL found, read from its SARIF files: how many of each level, and rule by rule where.

CodeQL keeps its rules, and so their levels, in the packs they came from (tool.extensions); the results only name them.
Looking for them in tool.driver alone finds none, and every result then reads as a warning."""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from urllib.parse import unquote

LEVELS = ("error", "warning", "note")
PLACES = 5  # shown for each rule; the count tells the rest
Json = dict[str, Any]


@dataclass
class Rule:
    key: str
    title: str
    level: str
    count: int = 0
    places: list[str] = field(default_factory=list)
    files: set[str] = field(default_factory=set)

    def add(self, path: str, place: str) -> None:
        self.count += 1
        self.files.add(path)
        if place and place not in self.places and len(self.places) < PLACES:
            self.places.append(place)

    def item(self) -> Json:
        return {"name": self.title, "rule": self.key, "level": self.level, "count": self.count, "places": self.places}


def _pattern(globs: list[str]) -> Callable[[str], bool]:
    """Whether a path fits one of the globs; `**/` also stands for no folder at all."""
    signs = {"**/": "(?:.*/)?", "**": ".*", "*": "[^/]*", "?": "[^/]"}
    ready = ["".join(signs.get(part, re.escape(part)) for part in re.split(r"(\*\*/|\*\*|\*|\?)", glob)) for glob in globs]
    fits = re.compile("|".join(ready) or r"(?!)")
    return lambda path: bool(fits.fullmatch(path))


def _rule_of(result: Json, tool: Json) -> Json:
    """The rule a result names: by its place in the pack that holds it, else by its id in any of them."""
    named = result.get("rule") or {}
    packs = tool.get("extensions") or []
    at = (named.get("toolComponent") or {}).get("index")
    pack = packs[at] if isinstance(at, int) and 0 <= at < len(packs) else tool.get("driver") or {}
    rules = pack.get("rules") or []
    index = named.get("index", result.get("ruleIndex"))
    key = result.get("ruleId") or named.get("id")
    if isinstance(index, int) and 0 <= index < len(rules) and rules[index].get("id") == key:
        return dict(rules[index])
    every = (rule for one in (tool.get("driver") or {}, *packs) for rule in one.get("rules") or [])
    return next((dict(rule) for rule in every if rule.get("id") == key), {"id": key})


def _place(result: Json) -> tuple[str, str]:
    """The file, and the file with its line."""
    physical = ((result.get("locations") or [{}])[0]).get("physicalLocation") or {}
    path = unquote(str((physical.get("artifactLocation") or {}).get("uri") or ""))
    line = (physical.get("region") or {}).get("startLine")
    return path, f"{path}:{line}" if path and line else path


def _results(files: list[Path]) -> Iterator[tuple[Json, Json]]:
    for path in files:
        for run in json.loads(path.read_text(encoding="utf-8")).get("runs") or []:
            for result in run.get("results") or []:
                yield result, run.get("tool") or {}


def read(files: list[Path], excluded: list[str]) -> list[Rule]:
    """Every rule that found something outside the excluded paths: errors first, then the most found."""
    left_out = _pattern(excluded)
    found: dict[tuple[str, str], Rule] = {}
    for result, tool in _results(files):
        path, place = _place(result)
        if left_out(path):
            continue
        about = _rule_of(result, tool)
        level = str(result.get("level") or (about.get("defaultConfiguration") or {}).get("level") or "warning")
        key = str(about.get("id") or "?")
        title = str((about.get("shortDescription") or {}).get("text") or key)
        found.setdefault((key, level), Rule(key, title, level)).add(path, place)
    order = {level: at for at, level in enumerate(LEVELS)}
    return sorted(found.values(), key=lambda rule: (order.get(rule.level, len(order)), -rule.count, rule.key))


def counts(rules: list[Rule]) -> dict[str, int]:
    return {level: sum(rule.count for rule in rules if rule.level == level) for level in LEVELS}


def files_of(root: Path, endings: set[str], excluded: list[str]) -> int:
    """How many files a language has outside the excluded paths."""
    left_out = _pattern(excluded)
    paths = (path.relative_to(root) for path in root.rglob("*") if path.suffix.lower() in endings and path.is_file())
    return sum(1 for path in paths if ".git" not in path.parts and not left_out(path.as_posix()))


def error_share(rules: list[Rule], every: int) -> tuple[int, float]:
    """The files that hold an error, and what percent of the language's files they are."""
    wrong = len(set().union(*(rule.files for rule in rules if rule.level == "error")))
    return wrong, min(100.0, 100 * wrong / max(1, every))
