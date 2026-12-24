"""Which AI tools a repo shows, each with its proof. Everything it looks for is in resources/config/ai-tools.yml."""

from __future__ import annotations

import re
from collections import defaultdict
from collections.abc import Iterator, Mapping, Sequence
from dataclasses import dataclass
from typing import Final, Self

from app.contracts import Json
from app.enums import ProofKind, ToolKind
from app.modules.activity.git import GitCopy
from app.modules.activity.history import Commit
from app.modules.activity.logs import Move
from app.support.reading import matcher, parsed

SIGNATURE: Final = re.compile(r"^(?:[^\S\n]*(?:co-authored|assisted)-by:|[^\w\n]*generated (?:with|by)\b).*$", re.IGNORECASE | re.MULTILINE)
SAMPLES: Final = 3
LISTED: Final = 2
"""A line that names more tools than this is a list of them: it says nothing about the one that was used."""
IGNORE_FILES: Final = re.compile(r"(^|/)\.gitignore$")


@dataclass(frozen=True, slots=True)
class Tool:
    key: str
    name: str
    icon: str
    kind: ToolKind
    signed: re.Pattern[str] | None
    files: re.Pattern[str] | None
    ignore: re.Pattern[str] | None
    setup: tuple[str, ...]
    log: re.Pattern[str] | None
    named: re.Pattern[str] | None
    credit: re.Pattern[str] | None
    word: str
    """What git searches for before `named` is matched."""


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


@dataclass(frozen=True, slots=True)
class ToolRules:
    tools: tuple[Tool, ...]
    setups: tuple[Setup, ...]
    hint_limit: int

    @classmethod
    def read(cls, data: Json) -> Self:
        tools = tuple(
            Tool(
                key,
                one["name"],
                one["icon"],
                ToolKind(one["kind"]),
                matcher(one.get("signed")),
                matcher(one.get("files")),
                matcher(one.get("ignore")),
                tuple(one.get("setup", ())),
                matcher(one.get("log")),
                matcher(one.get("named")),
                matcher(one.get("credit")),
                one.get("word", key),
            )
            for key, one in data["tools"].items()
        )
        setups = tuple(Setup(re.compile(one["files"]), tuple(one["keys"])) for one in data["setups"])
        return cls(tools, setups, data["hintLimit"])

    @property
    def words(self) -> list[str]:
        return [tool.word for tool in self.tools if tool.named]

    def signs(self, name: str) -> bool:
        """Whether a name in a commit's last lines is one of the tools."""
        return any(tool.signed and tool.signed.search(name) for tool in self.tools)

    def catalogue(self) -> list[Json]:
        return [{"key": tool.key, "name": tool.name, "icon": tool.icon, "kind": tool.kind.value} for tool in self.tools]


type Line = tuple[str, int, str]
"""A line of a file: its path, its number and what it says."""


@dataclass(frozen=True, slots=True)
class Evidence:
    """What a repo gives to look at: its commits, every path of its branches, and the texts that name tools."""

    commits: Sequence[Commit]
    paths: frozenset[str]
    setups: Mapping[str, str]
    """Each name in a method's setup files, with the file."""
    ignored: Sequence[Line]
    moves: Sequence[Move] = ()
    written: Sequence[Line] = ()
    """Lines of documents that may name a tool."""


def _named(value: object) -> Iterator[str]:
    if isinstance(value, str):
        yield value
    if isinstance(value, list):
        yield from (item for item in value if isinstance(item, str))


def _setup_names(text: str, keys: Sequence[str]) -> Iterator[str]:
    data = parsed(text)
    for key in keys:
        yield from _named(data.get(key))


def gather(copy: GitCopy, commits: Sequence[Commit], heads: Mapping[str, Sequence[str]], rules: ToolRules) -> Evidence:
    """`heads` has the paths of every branch by its commit. A line is told as the first of them has it."""
    setups: dict[str, str] = {}
    ignored: dict[Line, None] = {}
    for head, paths in heads.items():
        for path in filter(IGNORE_FILES.search, paths):
            ignored.update(((path, index, line), None) for index, line in enumerate(copy.text(head, path).splitlines(), 1))
        for setup in rules.setups:
            for path in filter(setup.files.search, paths):
                setups.update(dict.fromkeys(_setup_names(copy.text(head, path), setup.keys), path))
    return Evidence(commits, frozenset(path for paths in heads.values() for path in paths), setups, tuple(ignored))


def signature_of(commit: Commit) -> str:
    return "\n".join([commit.author, *SIGNATURE.findall(commit.message)])


def _signed(tool: Tool, signatures: Sequence[tuple[Commit, str]]) -> Proof | None:
    found = [commit for commit, text in signatures if tool.signed and tool.signed.search(text)]
    if not found:
        return None
    return Proof(
        ProofKind.SIGNED, len(found), tuple(commit.sha for commit in found[:SAMPLES]), min(commit.written for commit in found).date().isoformat()
    )


def _files(tool: Tool, paths: frozenset[str]) -> Proof | None:
    found = sorted((path for path in paths if tool.files and tool.files.search(path)), key=lambda path: (path.count("/"), path))
    return Proof(ProofKind.FILES, len(found), tuple(found[:SAMPLES])) if found else None


def _spots(kind: ProofKind, found: Sequence[tuple[str, int]]) -> Proof | None:
    """A proof with the lines it stands on, one a file as long as there are files enough."""
    first: dict[str, int] = {}
    for path, line_number in found:
        first.setdefault(path, line_number)
    return Proof(kind, len(found), tuple(f"{path}:{line_number}" for path, line_number in list(first.items())[:SAMPLES])) if found else None


def _in_log(tool: Tool, moves: Sequence[Move]) -> Proof | None:
    return _spots(ProofKind.LOG, [(move.path, move.line) for move in moves if tool.log and tool.log.search(move.name)])


def _credited(tool: Tool, lines: Sequence[Line]) -> Proof | None:
    return _spots(ProofKind.CREDIT, [(path, line_number) for path, line_number, line in lines if tool.credit and tool.credit.search(line)])


def _set_up(tool: Tool, setups: Mapping[str, str]) -> Proof | None:
    files = tuple(dict.fromkeys(setups[name] for name in tool.setup if name in setups))
    return Proof(ProofKind.SETUP, 1, files) if files else None


def _written(tools: Sequence[Tool], lines: Sequence[Line]) -> dict[str, list[tuple[str, int]]]:
    found: defaultdict[str, list[tuple[str, int]]] = defaultdict(list)
    for path, line_number, line in lines:
        names = [tool.key for tool in tools if tool.named and tool.named.search(line)]
        if len(names) <= LISTED:
            for name in names:
                found[name].append((path, line_number))
    return found


def ignored_tools(evidence: Evidence, rules: ToolRules) -> dict[str, Line]:
    """Every tool an ignore file names, with the first line that does."""
    found: dict[str, Line] = {}
    for line in evidence.ignored:
        for tool in rules.tools:
            if tool.ignore and tool.ignore.search(line[2]):
                found.setdefault(tool.key, line)
    return found


def detect(evidence: Evidence, rules: ToolRules) -> tuple[Json, frozenset[str]]:
    """The tools with their proofs, and the commits an assistant signed."""
    signatures = [(commit, signature_of(commit)) for commit in evidence.commits]
    hints = ignored_tools(evidence, rules)
    hints = hints if len(hints) <= rules.hint_limit else {}
    written = _written(rules.tools, evidence.written)
    tools: list[Json] = []
    for tool in rules.tools:
        named = _spots(ProofKind.NAMED, written.get(tool.key, []))
        hint = _spots(ProofKind.HINT, [hints[tool.key][:2]]) if tool.key in hints else None
        shown = (_signed(tool, signatures), _in_log(tool, evidence.moves), _set_up(tool, evidence.setups), _files(tool, evidence.paths))
        every = (*shown, _credited(tool, evidence.written), named, hint)
        proofs = [proof for proof in every if proof]
        if proofs:
            tools.append({"key": tool.key, "proofs": [proof.json() for proof in proofs]})
    writers = [tool.signed for tool in rules.tools if tool.signed]
    signed = frozenset(commit.sha for commit, text in signatures if any(writer.search(text) for writer in writers))
    return {"tools": tools}, signed
