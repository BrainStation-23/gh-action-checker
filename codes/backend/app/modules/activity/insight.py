"""What a repo shows of the work with AI, read from the branch that holds it, each thing with how sure it is."""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, replace
from typing import Final, Self

from app.contracts import Json
from app.enums import ModelSource, ProofKind, Strength
from app.modules.activity.code import CodeRules
from app.modules.activity.git import GitCopy
from app.modules.activity.history import CELL, Commit
from app.modules.activity.logs import LogRules, read_logs
from app.modules.activity.models import ModelRules, find_models
from app.modules.activity.stages import BOX_WORDS, StageRules, count_boxes, read_stages
from app.modules.activity.tokens import add_up
from app.modules.activity.tools import Evidence, Line, ToolRules, detect, gather, ignored_tools
from app.modules.activity.ways import Look, WayRules, check_ways

MOST_HEADS: Final = 30
MOST_LINES: Final = 40_000
MOST_BYTES: Final = 8_000_000
DOCUMENT: Final = re.compile(r"\.(md|mdx|txt)$", re.IGNORECASE)


@dataclass(frozen=True, slots=True)
class Place:
    """Where the work with AI is read: the checked commit, or a branch with clearly more documents of a method."""

    commit: str
    branch: str = ""


@dataclass(frozen=True, slots=True)
class Seen:
    found: Json
    signed: frozenset[str]


@dataclass(frozen=True, slots=True)
class AiReader:
    code: CodeRules
    tools: ToolRules
    logs: LogRules
    stages: StageRules
    models: ModelRules
    ways: WayRules
    papers: re.Pattern[str]
    times_more: int
    skip: tuple[str, ...]

    @classmethod
    def read(cls, code: CodeRules, tools: Json, logs: Json, ways: Json, models: ModelRules) -> Self:
        known = ToolRules.read(tools)
        return cls(
            code,
            known,
            LogRules.read(logs),
            StageRules.read(logs),
            models,
            WayRules.read(ways, known.catalogue(), code),
            re.compile(logs["papers"]),
            logs["branch"],
            tuple(logs["skip"]),
        )

    def about(self) -> Json:
        return {"tools": self.tools.catalogue(), "makers": self.models.catalogue(), "ways": self.ways.catalogue()}

    def look(self, copy: GitCopy, commit: str, heads: Mapping[str, str], commits: Sequence[Commit]) -> Seen:
        few = dict(list(heads.items())[:MOST_HEADS])
        paths = {sha: [path for path, _ in copy.files(sha)] for sha in dict.fromkeys((*few.values(), commit))}
        place = self._place(commit, few, paths)
        here, blobs = paths[place.commit], copy.blobs(place.commit)
        logs = _texts(copy, place.commit, self.logs.files, here, blobs)
        lines = self._lines(copy, place.commit, here, logs)
        log = read_logs(logs, self.logs)
        evidence = gather(copy, commits, {sha: paths[sha] for sha in (place.commit, *few.values())}, self.tools)
        documents = [line for line in lines if DOCUMENT.search(line[0])]
        tools, signed = detect(replace(evidence, moves=log.moves, written=documents), self.tools)
        models = find_models(commits, lines, log, self.models)
        stages = read_stages(_texts(copy, place.commit, self.stages.files, here, blobs), self.stages)
        papers = [path for path in _once(here, blobs) if self.papers.search(path) and path not in log.machine]
        boxes = count_boxes(lines, frozenset(papers), self.stages)
        look = Look(
            commits,
            _made_by(copy, commits),
            list(heads),
            here,
            papers,
            lines,
            log,
            stages,
            boxes,
            tools["tools"],
            models,
            self._ignored(evidence),
            lambda path: copy.text(place.commit, path, MOST_BYTES),
        )
        found = {
            "tools": [{**tool, "strength": self._surest(ProofKind(proof["kind"]) for proof in tool["proofs"])} for tool in tools["tools"]],
            "models": [{**model, "strength": self._surest([ModelSource(model["source"])])} for model in models],
            "log": log.json(),
            "papers": self._weigh(copy, place.commit, papers),
            "stages": stages,
            "boxes": boxes,
            "spent": add_up(log.bills, self.models),
            "place": {"branch": place.branch, "commit": place.commit},
            **check_ways(look, self.ways),
        }
        return Seen(found, signed)

    def _lines(self, copy: GitCopy, commit: str, paths: Sequence[str], logs: Mapping[str, str]) -> list[Line]:
        """Every line that may say something. The logs are in memory already, and git takes longest over them."""
        words = "|".join((*self.models.words, BOX_WORDS, *self.tools.words, *self.ways.words))
        found = re.compile(words, re.IGNORECASE)
        but = [f":(exclude,glob)**/{name}{end}" for name in self.skip for end in ("", "/**")]
        but += [f":(exclude,literal){path}" for path in paths if self.logs.files.search(path)]
        in_logs = [(path, line_number, line) for path, text in logs.items() for line_number, line in enumerate(text.splitlines(), 1) if found.search(line)]
        return [*copy.matching(commit, words, MOST_LINES, but), *in_logs]

    def _place(self, commit: str, heads: Mapping[str, str], paths: Mapping[str, Sequence[str]]) -> Place:
        def papers(sha: str) -> int:
            return sum(bool(self.papers.search(path)) for path in paths[sha])

        if not heads:
            return Place(commit)
        branch = max(heads, key=lambda name: papers(heads[name]))
        most = papers(heads[branch])
        return Place(heads[branch], branch) if most > papers(commit) * self.times_more else Place(commit)

    def _surest(self, signs: Iterable[ProofKind | ModelSource]) -> str:
        order = list(Strength)
        return min((self.ways.worth(sign) for sign in signs), key=order.index).value

    def _ignored(self, evidence: Evidence) -> list[Line]:
        return list(ignored_tools(evidence, self.tools).values())

    def _weigh(self, copy: GitCopy, commit: str, papers: Sequence[str]) -> Json:
        """The documents of a method, and `all` lines of the same commit to measure them against."""
        lines, sizes = copy.lines(commit), dict(copy.files(commit))
        return {
            "files": len(papers),
            "lines": sum(lines.get(path, 0) for path in papers),
            "bytes": sum(sizes[path] for path in papers if path in lines),
            "all": sum(count for path, count in lines.items() if self.code.own(path)),
        }


def _once(paths: Sequence[str], blobs: Mapping[str, str]) -> list[str]:
    """Each content once, by its first path: a method may keep the same file in two folders."""
    first: dict[str, str] = {}
    for path in sorted(paths):
        first.setdefault(blobs.get(path, path), path)
    return list(first.values())


def _texts(copy: GitCopy, commit: str, files: re.Pattern[str], paths: Sequence[str], blobs: Mapping[str, str]) -> dict[str, str]:
    return {path: copy.text(commit, path, MOST_BYTES) for path in _once([path for path in paths if files.search(path)], blobs)}


def _made_by(copy: GitCopy, commits: Sequence[Commit]) -> dict[str, str]:
    """Who wrote and who made each commit, as git has it. It is matched against the names of tools and never kept."""
    known = {commit.sha for commit in commits}
    rows = (row.partition(CELL) for row in copy.answer("log", "--branches", f"--format=%H{CELL}%an <%ae> %cn <%ce>").splitlines())
    return {sha: who for sha, _, who in rows if sha in known}
