"""Reads the repo's own files, each by itself, so one that is broken or half written costs only itself.

Its last good version stays in use, and `READER.faults()` names it with the reason until it is fine again.
"""

from __future__ import annotations

import copy
import json
import re
from collections.abc import Callable
from dataclasses import dataclass
from functools import cache
from pathlib import Path
from typing import Any, Final, cast

import yaml

from app.contracts import Json
from app.enums import FaultKind, Instead
from app.settings import ROOT
from app.support.journal import Journal

log = Journal("files")
NO_DATES: Final = {
    first: [(tag, fits) for tag, fits in found if tag != "tag:yaml.org,2002:timestamp"] for first, found in yaml.SafeLoader.yaml_implicit_resolvers.items()
}
LOADER: Final[Any] = type("Loader", (getattr(yaml, "CSafeLoader", yaml.SafeLoader),), {"yaml_implicit_resolvers": NO_DATES})
"""Written in C where PyYAML has it, ten times as fast. A date stays as it was written: JSON has none, and one that does
not exist would break the whole file."""
BY_LEARNER: Final = frozenset({"results", "reports"})
"""Folders whose files are called after a learner."""

type Stamp = tuple[int, int] | None
type Parse = Callable[[str], Any]


def nothing(_: str) -> None:
    """In place of NaN and Infinity, which Python reads and no browser does."""


def _alike(one: object, usual: object) -> bool:
    if isinstance(usual, int | float) and not isinstance(usual, bool):
        return isinstance(one, int | float)
    return isinstance(one, type(usual))


def whole(data: Json, usual: Json) -> Json:
    """With the usual value in place of one that is missing or of another kind."""
    return {**data, **{key: copy.deepcopy(value) for key, value in usual.items() if not _alike(data.get(key), value)}}


@dataclass(frozen=True, slots=True)
class Fault:
    """What is wrong with a file as it is now."""

    path: Path
    kind: FaultKind
    #: the line or the entry, from 1; 0 when there is none to name
    position: int
    instead: Instead
    stamp: Stamp

    @property
    def place(self) -> str:
        """From the repo's root. A file that is called after a learner is told by its folder."""
        inside = self.path.relative_to(ROOT) if self.path.is_relative_to(ROOT) else Path(self.path.name)
        return (inside.parent if inside.parent.name in BY_LEARNER else inside).as_posix()


class Broken(ValueError):
    def __init__(self, kind: FaultKind, position: int = 0) -> None:
        super().__init__(f"{kind} {position or ''}".strip())
        self.kind = kind
        self.position = position


def _stamp(path: Path) -> Stamp:
    try:
        about = path.stat()
    except OSError:
        return None
    return about.st_mtime_ns, about.st_size


def _from_json(text: str) -> Any:
    try:
        return json.loads(text, parse_constant=nothing)
    except json.JSONDecodeError as error:
        raise Broken(FaultKind.LINE, error.lineno) from error


def _from_yaml(text: str) -> Any:
    """A file of comments only says nothing, and that is fine; one without a letter was cut off."""
    if not text.strip():
        raise Broken(FaultKind.LINE, 1)
    try:
        return yaml.load(text, Loader=LOADER) or {}  # noqa: S506 - LOADER is one of the two safe ones
    except yaml.MarkedYAMLError as error:
        raise (Broken(FaultKind.LINE, error.problem_mark.line + 1) if error.problem_mark else Broken(FaultKind.SHAPE)) from error


def _mapping(raw: bytes, parse: Parse) -> Json:
    try:
        data = parse(raw.decode("utf-8-sig"))
    except Broken:
        raise
    except UnicodeDecodeError as error:
        raise Broken(FaultKind.LINE, _line(raw, error.start)) from error
    except (yaml.YAMLError, ValueError, RecursionError, LookupError, AttributeError) as error:
        # The last two are PyYAML's own, over a value that does not fit its tag: `!!int ""`, `!!timestamp x`.
        raise Broken(FaultKind.SHAPE) from error
    if not isinstance(data, dict):
        raise Broken(FaultKind.SHAPE)
    return data


def parsed(text: str) -> Json:
    """What a yaml text of a learner's repo says, or {}: nobody here can mend it, so it is no fault."""
    try:
        return _mapping(text.encode(errors="replace"), _from_yaml)
    except Broken:
        return {}


def matcher(text: str | None) -> re.Pattern[str] | None:
    """A pattern from a settings file, for letters of any size. None where the file has none."""
    return re.compile(text, re.IGNORECASE) if text else None


def _line(raw: bytes, position: int) -> int:
    return raw.count(b"\n", 0, position) + 1


class Reader:
    def __init__(self) -> None:
        self._good: dict[Path, bytes] = {}
        self._seen: dict[Path, Stamp] = {}
        """The version each file was read in last, looked up before the reading: it may change meanwhile."""
        self._faults: dict[tuple[Path, FaultKind, int], Fault] = {}
        self.revision = 0
        """Grows whenever a fault comes or goes."""

    def json(self, path: Path) -> Json:
        return self.read(path, _from_json)

    def yaml(self, path: Path) -> Json:
        return self.read(path, _from_yaml)

    def text(self, path: Path) -> str | None:
        """A document, with a mark in place of each letter that cannot be read."""
        self._seen[path] = _stamp(path)
        try:
            raw = path.read_bytes()
        except (FileNotFoundError, NotADirectoryError):
            return None
        except OSError as error:
            self.blame(path, FaultKind.OPEN, error=error)
            return None
        try:
            text = raw.decode("utf-8-sig")
        except UnicodeDecodeError as error:
            self.blame(path, FaultKind.LINE, _line(raw, error.start), error=error, instead=Instead.MARKED)
            return raw.decode("utf-8-sig", errors="replace")
        self._heal(path)
        return text

    def each[Found](self, path: Path, entries: object, make: Callable[[Any], Found], last: Callable[[Any], Found | None] = lambda _: None) -> list[Found]:
        """What is made of the entries of a file. In place of one that does not fit stands its last good version, or nothing."""
        found: list[Found] = []
        for index, entry in enumerate(entries if isinstance(entries, list) else [], 1):
            try:
                found.append(make(entry))
            except Exception as error:
                good = last(entry)
                self.blame(path, FaultKind.ENTRY, index, error=error, instead=Instead.LEFT if good is None else Instead.LAST)
                found += [] if good is None else [good]
        return found

    def blame(self, path: Path, kind: FaultKind, position: int = 0, *, error: BaseException, instead: Instead = Instead.LEFT) -> None:
        """Names a file that does not hold what it should. The log hears of it once."""
        fault = Fault(path, kind, position, instead, self._seen.get(path) or _stamp(path))
        if self._faults.get((path, kind, position)) == fault:
            return
        self._drop_older(path)
        self._faults[path, kind, position] = fault
        self.revision += 1
        log.warn("a file is broken", error, file=fault.place, at=position or "", hint=instead.value)

    def faults(self) -> list[Fault]:
        """Every file that is broken as it is now. One that changed since is read again before it is named again."""
        known = sorted(self._faults.copy().items(), key=lambda pair: (str(pair[0][0]), pair[0][2]))
        return [fault for _, fault in known if fault.stamp and _stamp(fault.path) == fault.stamp]

    def read(self, path: Path, parse: Parse) -> Json:
        """What a file holds, or {} when there is none. Whoever asks may change it. `parse` raises when it does not understand."""
        self._seen[path] = _stamp(path)
        try:
            raw = path.read_bytes()
            data = _mapping(raw, parse)
        except (FileNotFoundError, NotADirectoryError):
            return {}
        except OSError as error:
            return self._last(path, parse, FaultKind.OPEN, 0, error)
        except Broken as error:
            return self._last(path, parse, error.kind, error.position, error.__cause__ or error)
        self._good[path] = raw
        self._heal(path)
        return data

    def _last(self, path: Path, parse: Parse, kind: FaultKind, position: int, error: BaseException) -> Json:
        good = self._good.get(path)
        self.blame(path, kind, position, error=error, instead=Instead.LEFT if good is None else Instead.LAST)
        return _mapping(good, parse) if good is not None else {}

    def _heal(self, path: Path) -> None:
        older = self._drop_older(path)
        if older:
            self.revision += 1
            log.note("a broken file is read again", "it changed", file=older[0].place)

    def _drop_older(self, path: Path) -> list[Fault]:
        """Forgets what was wrong with an earlier version. What the entries of this one did wrong stays."""
        now = self._seen.get(path)
        gone = [key for key, fault in self._faults.copy().items() if key[0] == path and (fault.stamp != now or fault.kind is FaultKind.OPEN)]
        return [self._faults.pop(key) for key in gone]


READER: Final = Reader()
_KEPT: Final[list[Callable[[], None]]] = []


def until_changed[**Asked, Found](make: Callable[Asked, Found]) -> Callable[Asked, Found]:
    """Made once and kept until one of the files changes."""
    kept = cache(make)
    _KEPT.append(kept.cache_clear)
    return cast("Callable[Asked, Found]", kept)


def files_changed() -> None:
    for clear in _KEPT:
        clear()
