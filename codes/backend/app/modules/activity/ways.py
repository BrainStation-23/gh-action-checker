"""The ways the work with AI is looked for, each with what it found. The list is resources/config/ai-ways.yml."""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from typing import Final, Self

from app.contracts import Json
from app.enums import FileKind, LogEvent, ModelSource, ProofKind, SampleKind, Strength
from app.modules.activity.code import CodeRules
from app.modules.activity.history import Commit
from app.modules.activity.logs import Log, pattern
from app.modules.activity.tools import Line

SAMPLES: Final = 3
TRAILER: Final = re.compile(r"^[\w-]+-by:", re.IGNORECASE)


@dataclass(frozen=True, slots=True)
class Look:
    """What was gathered from one repo, for every way to count in."""

    commits: Sequence[Commit]
    made_by: Mapping[str, str]
    """Author and committer of each commit, as git writes them."""
    branches: Sequence[str]
    paths: Sequence[str]
    papers: Sequence[str]
    lines: Sequence[Line]
    log: Log
    stages: Sequence[Json]
    boxes: Json
    tools: Sequence[Json]
    models: Sequence[Json]
    ignored: Sequence[Line]
    text: Callable[[str], str]


@dataclass(frozen=True, slots=True)
class Way:
    key: str
    icon: str
    strength: Strength
    gives: SampleKind
    how: str
    by: str
    of: frozenset[str]
    proof: ProofKind | None
    source: ModelSource | None
    files: re.Pattern[str] | None
    line: re.Pattern[str] | None
    words: str
    each_file: bool

    @classmethod
    def read(cls, key: str, one: Json) -> Self:
        by = one["by"]
        if by not in FINDERS:
            raise ValueError(f"ai-ways.yml: {key} is looked up by {by}, which is none of {', '.join(FINDERS)}")
        return cls(
            key,
            one["icon"],
            Strength(one["strength"]),
            SampleKind(one["gives"]),
            one["how"],
            by,
            frozenset(one.get("of", ())),
            ProofKind(one["proof"]) if "proof" in one else None,
            ModelSource(one["source"]) if "source" in one else None,
            re.compile(one["files"]) if "files" in one else None,
            pattern(one["line"]) if "line" in one else None,
            one.get("words", ""),
            one.get("each") == SampleKind.FILE,
        )


@dataclass(frozen=True, slots=True)
class WayRules:
    ways: tuple[Way, ...]
    kinds: Mapping[str, str]
    """Whether a tool writes code or is a method, by its key."""
    code: CodeRules
    body: int
    fast_lines: int
    per_minute: int

    @classmethod
    def read(cls, data: Json, tools: Sequence[Json], code: CodeRules) -> Self:
        limits = data["limits"]
        ways = tuple(Way.read(key, one) for key, one in data["ways"].items())
        missing = {*ProofKind, *ModelSource} - {way.proof for way in ways} - {way.source for way in ways}
        if missing:
            raise ValueError(f"ai-ways.yml: no way says what these are worth: {', '.join(sorted(missing))}")
        return cls(ways, {tool["key"]: tool["kind"] for tool in tools}, code, limits["body"], limits["lines"], limits["perMinute"])

    @property
    def words(self) -> list[str]:
        return [way.words for way in self.ways if way.words]

    def catalogue(self) -> list[Json]:
        return [{"key": way.key, "icon": way.icon, "strength": way.strength.value, "gives": way.gives.value, "how": way.how} for way in self.ways]

    def worth(self, sign: ProofKind | ModelSource) -> Strength:
        """What a tool is worth by its proof, or a model by its source."""
        kind = type(sign)
        return _best([way.strength for way in self.ways if (way.proof if kind is ProofKind else way.source) is sign])


def _best(found: Sequence[Strength]) -> Strength:
    return min(found, key=list(Strength).index)


type Found = tuple[int, Sequence[str]]
type Finder = Callable[[Look, Way, WayRules], Found]


def _spots(found: Sequence[tuple[str, int]]) -> list[str]:
    """Where something was found, one line a file."""
    first: dict[str, int] = {}
    for path, line_number in found:
        first.setdefault(path, line_number)
    return [f"{path}:{line_number}" for path, line_number in first.items()]


def _files(look: Look, way: Way, _: WayRules) -> Found:
    found = [path for path in look.paths if way.files and way.files.search(path)]
    return len(found), sorted(found, key=lambda path: (path.count("/"), path))


def _text(look: Look, way: Way, _: WayRules) -> Found:
    found = [
        (path, line_number) for path, line_number, line in look.lines if way.line and way.line.search(line) and (way.files is None or way.files.search(path))
    ]
    spots = _spots(found)
    return len(spots) if way.each_file else len(found), spots


def _branches(look: Look, way: Way, _: WayRules) -> Found:
    found = [name for name in look.branches if way.line and way.line.search(name)]
    return len(found), found


def _proofs(look: Look, way: Way, rules: WayRules) -> Found:
    found = [
        proof
        for tool in look.tools
        if not way.of or rules.kinds[tool["key"]] in way.of
        for proof in tool["proofs"]
        if proof["kind"] == way.proof
    ]
    return sum(proof["count"] for proof in found), list(dict.fromkeys(sample for proof in found for sample in proof["samples"]))


def _models(look: Look, way: Way, _: WayRules) -> Found:
    found = [model for model in look.models if model["source"] == way.source]
    return sum(model["count"] for model in found), list(dict.fromkeys(sample for model in found for sample in model["samples"]))


def _log(look: Look, way: Way, _: WayRules) -> Found:
    kinds = {LogEvent(kind) for kind in way.of}
    found = [entry for entry in look.log.entries if entry.kind in kinds]
    return len(found), [f"{entry.path}:{entry.line}" for entry in found[:SAMPLES]]


def _bill(look: Look, _: Way, __: WayRules) -> Found:
    return len(look.log.bills), [f"{bill.path}:{bill.line}" for bill in look.log.bills[:SAMPLES]]


def _stages(look: Look, _: Way, __: WayRules) -> Found:
    return max((road["done"] for road in look.stages), default=0), [road["path"] for road in look.stages if road["done"]]


def _boxes(look: Look, _: Way, __: WayRules) -> Found:
    return look.boxes["done"], [path for path, done, _all in look.boxes["list"] if done]


def _papers(look: Look, _: Way, __: WayRules) -> Found:
    return len(look.papers), sorted(look.papers, key=lambda path: (path.count("/"), path))


def _skills(look: Look, way: Way, _: WayRules) -> Found:
    """A lock file lists the skills by name; without one, each skill is a folder of its own."""
    found = [path for path in look.paths if way.files and way.files.search(path)]
    names: set[str] = {path.rsplit("/", 2)[-2] for path in found if not path.endswith(".json")}
    for path in (path for path in found if path.endswith(".json")):
        try:
            listed = json.loads(look.text(path)).get("skills", {})
        except (ValueError, AttributeError, RecursionError):
            continue
        names.update(listed if isinstance(listed, dict) else ())
    return len(names), found


def _ignored(look: Look, _: Way, __: WayRules) -> Found:
    return len(look.ignored), _spots([(path, line_number) for path, line_number, _line in look.ignored])


def _authors(look: Look, way: Way, _: WayRules) -> Found:
    found = [sha for sha, who in look.made_by.items() if way.line and way.line.search(who)]
    return len(found), found


def _bodies(look: Look, _: Way, rules: WayRules) -> Found:
    def rows(commit: Commit) -> int:
        return sum(bool(line.strip()) and not TRAILER.match(line) for line in commit.message.splitlines()[1:])

    found = [commit.sha for commit in look.commits if not commit.merge and rows(commit) >= rules.body]
    return len(found), found


def _pace(look: Look, _: Way, rules: WayRules) -> Found:
    """Commits with more code than anybody types in the time since the same person's commit before."""
    found: list[str] = []
    before: dict[str, Commit] = {}
    for commit in sorted((one for one in look.commits if not one.merge), key=lambda one: one.written):
        last, before[commit.author] = before.get(commit.author), commit
        code = sum(change.added for change in commit.changes if rules.code.own(change.path) and rules.code.language(change.path)[1] in {FileKind.CODE, FileKind.TEST})
        if last and code >= rules.fast_lines and code >= rules.per_minute * max((commit.written - last.written).total_seconds() / 60, 1):
            found.append(commit.sha)
    return len(found), found[::-1]


FINDERS: Final[dict[str, Finder]] = {
    "files": _files,
    "text": _text,
    "branches": _branches,
    "proofs": _proofs,
    "models": _models,
    "log": _log,
    "bill": _bill,
    "stages": _stages,
    "boxes": _boxes,
    "papers": _papers,
    "skills": _skills,
    "ignored": _ignored,
    "authors": _authors,
    "bodies": _bodies,
    "pace": _pace,
}


def check_ways(look: Look, rules: WayRules) -> Json:
    """Every way that found something, and how sure the repo is on the whole: as sure as its best way."""
    found: list[Json] = []
    best: list[Strength] = []
    for way in rules.ways:
        count, samples = FINDERS[way.by](look, way, rules)
        if count:
            found.append({"key": way.key, "count": count, "samples": list(samples[:SAMPLES])})
            best.append(way.strength)
    return {"ways": found, "surest": _best(best).value if best else ""}
