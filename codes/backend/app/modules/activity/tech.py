"""What a repo is built with: frameworks, databases, containers, scripts, test tools. All it looks for is in
resources/config/tech.yml; the files are only read, never run."""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Iterable, Iterator
from dataclasses import dataclass
from typing import Any, Final, Self

from app.contracts import Json
from app.modules.activity.git import GitCopy

IMAGE: Final = re.compile(r"""^\s*(?:-\s+)?(?:FROM\s+(?:--\S+\s+)?|image:\s*["']?)([^\s"'$@]+)""", re.MULTILINE | re.IGNORECASE)


def _listed(text: str, lists: Iterable[str]) -> Iterator[str]:
    try:
        data: Any = json.loads(text)
    except ValueError:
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
    names: re.Pattern[str] | None

    @classmethod
    def read(cls, data: Json) -> Self:
        names = data.get("names")
        return cls(re.compile(data["files"]), tuple(data.get("lists", ())), re.compile(names, re.MULTILINE) if names else None)

    def packages(self, text: str) -> Iterator[str]:
        if self.names is None:
            return _listed(text, self.lists)
        return (next(filter(None, match.groups())) for match in self.names.finditer(text))


def _pattern(text: str | None) -> re.Pattern[str] | None:
    return re.compile(text, re.IGNORECASE) if text else None


@dataclass(frozen=True, slots=True)
class Tech:
    key: str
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
    most: int
    samples: int

    @classmethod
    def read(cls, data: Json) -> Self:
        tech = tuple(
            Tech(key, *(_pattern(one.get(proof)) for proof in ("packages", "images", "files", "said"))) for key, one in data["tech"].items()
        )
        manifests = tuple(Manifest.read(one) for one in data["manifests"].values())
        locks, images, settings = (re.compile(data[name]) for name in ("locks", "images", "settings"))
        return cls(tech, manifests, locks, images, settings, data["limits"]["files"], data["limits"]["samples"])


type Named = list[tuple[str, str]]
"""A name, and the file it was found in."""


@dataclass(frozen=True, slots=True)
class Traces:
    paths: list[str]
    packages: Named
    images: Named
    said: Named


def _image_name(image: str) -> str:
    """Without its tag. A port also has a colon, but always a slash after it."""
    name, colon, tag = image.rpartition(":")
    return name if colon and "/" not in tag else image


def _trace(copy: GitCopy, commit: str, paths: list[str], rules: TechRules) -> Traces:
    def texts(pattern: re.Pattern[str]) -> Iterator[tuple[str, str]]:
        wanted = [path for path in paths if pattern.search(path)][: rules.most]
        return ((path, copy.text(commit, path)) for path in wanted)

    packages = [(name, path) for one in rules.manifests for path, text in texts(one.files) for name in one.packages(text)]
    images = [(_image_name(name), path) for path, text in texts(rules.images) for name in IMAGE.findall(text)]
    return Traces(paths, packages, images, [(text, path) for path, text in texts(rules.settings)])


def _proofs(tech: Tech, traces: Traces) -> list[str]:
    """The files that show it, each once, the plainest proof first."""
    found = [path for name, path in traces.packages if tech.packages and tech.packages.fullmatch(name)]
    found += [path for name, path in traces.images if tech.images and tech.images.fullmatch(name)]
    found += [path for path in traces.paths if tech.files and tech.files.search(path)]
    found += [path for text, path in traces.said if tech.said and tech.said.search(text)]
    return list(dict.fromkeys(found))


def built_with(copy: GitCopy, commit: str, own: Callable[[str], bool], rules: TechRules) -> Json:
    paths = [path for path, _ in copy.files(commit) if own(path) or rules.locks.search(path)]
    traces = _trace(copy, commit, paths, rules)
    shown = ((tech, _proofs(tech, traces)) for tech in rules.tech)
    return {"tech": [{"key": tech.key, "count": len(files), "files": files[: rules.samples]} for tech, files in shown if files]}
