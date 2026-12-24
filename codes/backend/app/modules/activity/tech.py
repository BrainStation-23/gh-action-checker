"""What a repo is built with: frameworks, databases, containers, scripts, test tools. All it looks for is in
resources/config/tech.yml; the files are only read, never run."""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Iterable, Iterator
from dataclasses import dataclass
from typing import Any, Final, Self

from app.contracts import Json
from app.enums import TechKind
from app.modules.activity.git import GitCopy
from app.support.reading import matcher

IMAGE: Final = re.compile(r"""^[^\S\n]*(?:-[^\S\n]+)?(?:FROM\s+(?:--\S+\s+)?|image:\s*["']?)([^\s"'$@]+)""", re.MULTILINE | re.IGNORECASE)


def _listed(text: str, lists: Iterable[str]) -> Iterator[str]:
    try:
        data: Any = json.loads(text)
    except (ValueError, RecursionError):
        return
    if not isinstance(data, dict):
        return
    for name in lists:
        found = data.get(name)
        yield from found if isinstance(found, dict) else ()


@dataclass(frozen=True, slots=True)
class Manifest:
    """A file that lists packages: under some keys of its JSON, or wherever a pattern finds a name."""

    files: re.Pattern[str]
    lists: tuple[str, ...]
    spare: tuple[str, ...]
    """The lists of what only the work on the repo needs."""
    names: re.Pattern[str] | None

    @classmethod
    def read(cls, data: Json) -> Self:
        names = data.get("names")
        lists, spare = (tuple(data.get(name, ())) for name in ("lists", "spare"))
        return cls(re.compile(data["files"]), lists, spare, re.compile(names, re.MULTILINE) if names else None)

    def packages(self, text: str) -> Iterator[str]:
        if self.names is None:
            return _listed(text, (*self.lists, *self.spare))
        return (next(filter(None, match.groups())) for match in self.names.finditer(text))

    def spared(self, text: str) -> set[str]:
        """The packages the app itself does not ask for."""
        return set(_listed(text, self.spare)) - set(_listed(text, self.lists)) if self.spare else set()


@dataclass(frozen=True, slots=True)
class Tech:
    key: str
    kind: TechKind
    packages: re.Pattern[str] | None
    images: re.Pattern[str] | None
    files: re.Pattern[str] | None
    said: re.Pattern[str] | None


@dataclass(frozen=True, slots=True)
class TechRules:
    tech: tuple[Tech, ...]
    manifests: tuple[Manifest, ...]
    locks: re.Pattern[str]
    images: re.Pattern[str]
    settings: re.Pattern[str]
    tests: re.Pattern[str]
    most: int
    samples: int

    @classmethod
    def read(cls, data: Json) -> Self:
        tech = tuple(
            Tech(key, TechKind(one["kind"]), *(matcher(one.get(proof)) for proof in ("packages", "images", "files", "said")))
            for key, one in data["tech"].items()
        )
        manifests = tuple(Manifest.read(one) for one in data["manifests"].values())
        locks, images, settings, tests = (re.compile(data[name]) for name in ("locks", "images", "settings", "tests"))
        return cls(tech, manifests, locks, images, settings, tests, data["limits"]["files"], data["limits"]["samples"])


type Named = list[tuple[str, str]]
"""A name, and the file it was found in."""


@dataclass(frozen=True, slots=True)
class Traces:
    paths: list[str]
    packages: Named
    images: Named
    said: Named
    spare: frozenset[tuple[str, str]]
    """The packages of a file that only the work on the repo needs."""


def _image_name(image: str) -> str:
    """Without its tag. A port also has a colon, but always a slash after it."""
    name, colon, tag = image.rpartition(":")
    return name if colon and "/" not in tag else image


def _trace(copy: GitCopy, commit: str, paths: list[str], rules: TechRules) -> Traces:
    def texts(pattern: re.Pattern[str]) -> Iterator[tuple[str, str]]:
        wanted = [path for path in paths if pattern.search(path)][: rules.most]
        return ((path, copy.text(commit, path)) for path in wanted)

    manifests = [(one, path, text) for one in rules.manifests for path, text in texts(one.files)]
    packages = [(name, path) for one, path, text in manifests for name in one.packages(text)]
    spare = frozenset((name, path) for one, path, text in manifests for name in one.spared(text))
    images = [(_image_name(name), path) for path, text in texts(rules.images) for name in IMAGE.findall(text)]
    return Traces(paths, packages, images, [(text, path) for path, text in texts(rules.settings)], spare)


def _proofs(tech: Tech, traces: Traces) -> list[str]:
    """The files that show it, each once, the plainest proof first."""
    found = [path for name, path in traces.packages if tech.packages and tech.packages.fullmatch(name)]
    found += [path for name, path in traces.images if tech.images and tech.images.fullmatch(name)]
    found += [path for path in traces.paths if tech.files and tech.files.search(path)]
    found += [path for text, path in traces.said if tech.said and tech.said.search(text)]
    return list(dict.fromkeys(found))


def _is_for_tests(tech: Tech, files: list[str], traces: Traces, tests: re.Pattern[str]) -> bool:
    """Whether a database shows nowhere but in tests and among what only the work on the repo needs."""
    if tech.kind is not TechKind.DATA:
        return False
    asked = {(name, path) for name, path in traces.packages if tech.packages and tech.packages.fullmatch(name)}
    spare = {path for _, path in asked & traces.spare} - {path for _, path in asked - traces.spare}
    return all(path in spare or tests.search(path) for path in files)


def _entry(tech: Tech, files: list[str], traces: Traces, rules: TechRules) -> Json:
    told = {"tests": True} if _is_for_tests(tech, files, traces, rules.tests) else {}
    return {"key": tech.key, "count": len(files), "files": files[: rules.samples], **told}


def built_with(copy: GitCopy, commit: str, own: Callable[[str], bool], rules: TechRules) -> Json:
    paths = [path for path, _ in copy.files(commit) if own(path) or rules.locks.search(path)]
    paths += copy.workflows_above(commit)
    traces = _trace(copy, commit, paths, rules)
    shown = ((tech, _proofs(tech, traces)) for tech in rules.tech)
    return {"tech": [_entry(tech, files, traces, rules) for tech, files in shown if files]}
