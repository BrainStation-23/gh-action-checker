"""Which models a repo names, and how sure each name is: signed under a commit, billed in a log, set for a tool, or only mentioned."""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from typing import Final, Self

from app.contracts import Json
from app.enums import ModelSource
from app.modules.activity.history import Commit
from app.modules.activity.logs import Log
from app.modules.activity.tools import Line, signature_of

SAMPLES: Final = 3


@dataclass(frozen=True, slots=True)
class Maker:
    key: str
    name: str
    icon: str
    label: str
    patterns: tuple[re.Pattern[str], ...]
    words: tuple[str, ...]
    """What git searches for before the patterns are matched."""

    def models(self, text: str) -> Iterator[str]:
        for pattern in self.patterns:
            for found in pattern.finditer(text):
                parts = found.groupdict()
                version = ".".join(part for part in (parts["major"], parts.get("minor")) if part)
                family = parts["family"].upper() if len(parts["family"]) == 3 else parts["family"].capitalize()
                yield self.label.format(family=family, version=self._written(version))

    def _written(self, version: str) -> str:
        """One model has one name, whether a file writes "3.1-pro" or "3.1 Pro"."""
        return version.lower().replace("-", " ").title() if " " in self.label else version.lower()


@dataclass(frozen=True, slots=True)
class ModelRules:
    makers: tuple[Maker, ...]
    setup: re.Pattern[str]
    templates: re.Pattern[str]

    @classmethod
    def read(cls, data: Json) -> Self:
        makers = tuple(
            Maker(key, one["name"], one["icon"], one["label"], tuple(re.compile(text, re.IGNORECASE) for text in one["patterns"]), tuple(one["words"]))
            for key, one in data["makers"].items()
        )
        return cls(makers, re.compile(data["setup"]), re.compile(data["templates"]))

    def catalogue(self) -> dict[str, Json]:
        return {maker.key: {"name": maker.name, "icon": maker.icon} for maker in self.makers}

    @property
    def words(self) -> list[str]:
        return [word for maker in self.makers for word in maker.words]

    def named(self, text: str) -> set[tuple[str, str]]:
        return {(maker.key, model) for maker in self.makers for model in maker.models(text)}


type Seen = dict[tuple[str, str, ModelSource], Counter[str]]


def _in_files(lines: Sequence[Line], log: Log, rules: ModelRules) -> Iterator[tuple[tuple[str, str, ModelSource], str, int]]:
    """A log that a tool writes by itself is left out: its bills are read apart."""
    for path, line_number, line in lines:
        if rules.templates.search(path) or path in log.machine:
            continue
        source = ModelSource.SETUP if rules.setup.search(path) else ModelSource.MENTION
        for maker, model in rules.named(line):
            yield (maker, model, source), path, line_number


def find_models(commits: Sequence[Commit], lines: Sequence[Line], log: Log, rules: ModelRules) -> list[Json]:
    seen: Seen = defaultdict(Counter)
    for one in commits:
        for maker, model in rules.named(signature_of(one)):
            seen[maker, model, ModelSource.SIGNED][one.sha] += 1
    for bill in log.bills:
        for maker, model in rules.named(bill.amounts.get("models", "")):
            seen[maker, model, ModelSource.LOG][f"{bill.path}:{bill.line}"] += 1
    first: dict[tuple[object, str], int] = {}
    for key, path, line_number in _in_files(lines, log, rules):
        seen[key][f"{path}:{first.setdefault((key, path), line_number)}"] += 1
    order = list(ModelSource)
    ranked = sorted(seen.items(), key=lambda pair: (order.index(pair[0][2]), -pair[1].total(), pair[0][1]))
    return [
        {"maker": maker, "model": model, "source": source.value, "count": found.total(), "samples": [where for where, _ in found.most_common(SAMPLES)]}
        for (maker, model, source), found in ranked
    ]
