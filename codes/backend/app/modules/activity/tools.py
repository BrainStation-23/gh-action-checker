"""Which AI tools a repo shows, each with its proof. Everything it looks for is in resources/config/ai-tools.yml."""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from typing import Final, Self

import yaml

from app.contracts import Json
from app.enums import ProofKind, ToolKind
from app.modules.activity.git import GitCopy
from app.modules.activity.history import Commit

SIGNATURE: Final = re.compile(r"^\s*(?:co-authored-by:|(?:\W*\s*)?generated (?:with|by)\b).*$", re.IGNORECASE | re.MULTILINE)
SAMPLES: Final = 3
IGNORE_FILES: Final = re.compile(r"(^|/)\.gitignore$")


@dataclass(frozen=True, slots=True)
class Tool:
    key: str
    name: str
    kind: ToolKind
    signed: re.Pattern[str] | None
    files: re.Pattern[str] | None
    ignore: re.Pattern[str] | None
    setup: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class Setup:
    files: re.Pattern[str]
    keys: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class Proof:
    kind: ProofKind
    count: int
    samples: tuple[str, ...]
    since: str = ""

    def json(self) -> Json:
        return {"kind": self.kind.value, "count": self.count, "samples": list(self.samples), "since": self.since}


def _pattern(text: str | None) -> re.Pattern[str] | None:
    return re.compile(text, re.IGNORECASE) if text else None


@dataclass(frozen=True, slots=True)
class ToolRules:
    tools: tuple[Tool, ...]
    setups: tuple[Setup, ...]
    models: re.Pattern[str]
    hint_limit: int

    @classmethod
    def read(cls, data: Json) -> Self:
        tools = tuple(
            Tool(
                key,
                one["name"],
                ToolKind(one["kind"]),
                _pattern(one.get("signed")),
                _pattern(one.get("files")),
                _pattern(one.get("ignore")),
                tuple(one.get("setup", ())),
            )
            for key, one in data["tools"].items()
        )
        setups = tuple(Setup(re.compile(one["files"]), tuple(one["keys"])) for one in data["setups"])
        return cls(tools, setups, re.compile(data["models"], re.IGNORECASE), data["hintLimit"])

    def catalogue(self) -> list[Json]:
        return [{"key": tool.key, "name": tool.name, "kind": tool.kind.value} for tool in self.tools]


@dataclass(frozen=True, slots=True)
class Evidence:
    """What a repo gives to look at: its commits, every path of its branches, and the texts that name tools."""

    commits: Sequence[Commit]
    paths: frozenset[str]
    setups: frozenset[str]
    ignored: str


def _named(value: object) -> Iterator[str]:
    if isinstance(value, str):
        yield value
    if isinstance(value, list):
        yield from (item for item in value if isinstance(item, str))


def _setup_names(text: str, keys: Sequence[str]) -> Iterator[str]:
    try:
        data = yaml.safe_load(text)
    except yaml.YAMLError:
        return
    if isinstance(data, dict):
        for key in keys:
            yield from _named(data.get(key))


def gather(copy: GitCopy, commits: Sequence[Commit], heads: Sequence[str], rules: ToolRules) -> Evidence:
    paths: set[str] = set()
    setups: set[str] = set()
    ignored: list[str] = []
    for head in heads:
        found = [path for path, _ in copy.files(head)]
        paths.update(found)
        ignored.extend(copy.text(head, path) for path in found if IGNORE_FILES.search(path))
        for setup in rules.setups:
            for path in filter(setup.files.search, found):
                setups.update(_setup_names(copy.text(head, path), setup.keys))
    return Evidence(commits, frozenset(paths), frozenset(setups), "\n".join(ignored))


def signature_of(commit: Commit) -> str:
    return "\n".join([commit.author, *SIGNATURE.findall(commit.message)])


def _signed(tool: Tool, signatures: Sequence[tuple[Commit, str]]) -> Proof | None:
    found = [commit for commit, text in signatures if tool.signed and tool.signed.search(text)]
    if not found:
        return None
    return Proof(
        ProofKind.SIGNED, len(found), tuple(commit.sha for commit in found[:SAMPLES]), min(commit.at for commit in found).date().isoformat()
    )


def _files(tool: Tool, paths: frozenset[str]) -> Proof | None:
    found = sorted((path for path in paths if tool.files and tool.files.search(path)), key=lambda path: (path.count("/"), path))
    return Proof(ProofKind.FILES, len(found), tuple(found[:SAMPLES])) if found else None


def detect(evidence: Evidence, rules: ToolRules) -> tuple[Json, frozenset[str]]:
    """The tools with their proofs, and the commits an assistant signed."""
    signatures = [(commit, signature_of(commit)) for commit in evidence.commits]
    hinted = [tool.key for tool in rules.tools if tool.ignore and tool.ignore.search(evidence.ignored)]
    hints = frozenset(hinted) if len(hinted) <= rules.hint_limit else frozenset[str]()
    tools: list[Json] = []
    for tool in rules.tools:
        named = Proof(ProofKind.SETUP, 1, ()) if evidence.setups & set(tool.setup) else None
        sure = [proof for proof in (_signed(tool, signatures), named, _files(tool, evidence.paths)) if proof]
        proofs = sure or [Proof(ProofKind.HINT, 1, (".gitignore",))] * (tool.key in hints)
        if proofs:
            tools.append({"key": tool.key, "proofs": [proof.json() for proof in proofs]})
    writers = [tool.signed for tool in rules.tools if tool.signed]
    signed = frozenset(commit.sha for commit, text in signatures if any(writer.search(text) for writer in writers))
    models = Counter(
        name for _, text in signatures for name in {found.strip().removeprefix("Claude ") for found in rules.models.findall(text)}
    )
    return {"tools": tools, "models": [[name, count] for name, count in models.most_common()]}, signed
