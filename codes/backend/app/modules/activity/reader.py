"""Turns one repo's copy into its counts. Every rule it goes by is in resources/config."""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass
from typing import Final, Self

from app.contracts import Json
from app.enums import FaultKind
from app.modules.activity.alike import AlikeRules, prints_of
from app.modules.activity.claims import ClaimRules, check_claims
from app.modules.activity.code import CodeRules, count_files
from app.modules.activity.git import GitCopy
from app.modules.activity.growth import GrowthRules, Mark, grow
from app.modules.activity.history import Commit, HistoryRules, in_time, read_commits, summarise
from app.modules.activity.insight import AiReader, Seen
from app.modules.activity.likeness import PRINTS
from app.modules.activity.logs import LogRules
from app.modules.activity.models import ModelRules
from app.modules.activity.people import PeopleRules
from app.modules.activity.stages import StageRules
from app.modules.activity.tech import TechRules, built_with
from app.modules.activity.tokens import TokenRules, estimate
from app.modules.activity.tools import ToolRules
from app.modules.activity.work import WorkRules, describe, listed
from app.settings import RESOURCES
from app.support.journal import Journal
from app.support.parts import Parts
from app.support.reading import READER
from app.support.tech import tech_file

log = Journal("activity")
AI: Final = ("tools", "models", "log", "papers", "stages", "boxes", "spent", "place", "ways", "surest")
CODE: Final = ("files", "given", "bytes", "lines", "fileKinds", "languages")
WORK: Final = ("written", "dayKinds", "moves", "sizes", "habits", "latest")
GROWN: Final = ("growth", "grown")
UNSEEN: Final = Seen({}, frozenset())


def _load(name: str) -> Json:
    return READER.yaml(RESOURCES / "config" / name)


def _made[Rules](name: str, make: Callable[[Json], Rules]) -> Rules:
    """Rules out of a file. When they do not fit, the page names it; one that is broken was named by the reader."""
    found = _load(name)
    try:
        return make(found)
    except Exception as error:
        if found:
            READER.blame(RESOURCES / "config" / name, FaultKind.SHAPE, error=error)
        raise


def _without_lacking(found: Json, parts: Parts) -> Json:
    return {**{key: value for key, value in found.items() if key not in parts.broken}, **parts.named()}


def _counting(rules: Json, tools: ToolRules) -> tuple[CodeRules, HistoryRules, WorkRules, GrowthRules]:
    code = CodeRules.read(rules)
    work = WorkRules.read(rules, code)
    people = PeopleRules(rules["limits"]["people"], re.compile(rules["bots"]), tools.signs)
    history = HistoryRules(code.own, rules["aliases"], people, rules["limits"]["files"])
    return code, history, work, GrowthRules.read(rules, work)


@dataclass(frozen=True, slots=True)
class RepoReader:
    code: CodeRules
    history: HistoryRules
    work: WorkRules
    tech: TechRules
    ai: AiReader
    claims: ClaimRules
    tokens: TokenRules
    growth: GrowthRules
    alike: AlikeRules

    @classmethod
    def from_files(cls) -> Self:
        """Raises when a file does not hold what it should."""
        models, claims, tokens = _made("ai-insight.yml", lambda told: (ModelRules.read(told), ClaimRules.read(told), TokenRules.read(told)))
        tools = _made("ai-tools.yml", ToolRules.read)
        code, history, work, growth = _made("activity.yml", lambda told: _counting(told, tools))
        _made("ai-logs.yml", lambda told: (LogRules.read(told), StageRules.read(told), re.compile(told["papers"]), told["branch"], told["skip"]))
        ai = _made("ai-ways.yml", lambda ways: AiReader.read(code, _load("ai-tools.yml"), _load("ai-logs.yml"), ways, models))
        return cls(code, history, work, TechRules.read(tech_file()), ai, claims, tokens, growth, _made("alike.yml", AlikeRules.read))

    def about(self) -> Json:
        """What the counts are named and drawn by."""
        return {**self.ai.about(), "sizes": self.work.bounds(), "guess": self.tokens.shown()}

    def read(self, copy: GitCopy, checked: str, until: str = "") -> Json:
        """With a lock date only what was there by then is counted, and `later` is how many commits came after it."""
        every, parts = read_commits(copy), Parts(log, "repo")
        found, signed = self._counted(copy, every, checked, until, parts)
        grown = parts.fields(GROWN, lambda: grow(copy, copy.heads(), every, signed, Mark(checked, until), self.growth))
        commit = copy.last(checked, until)
        alike = parts.fields((PRINTS,), lambda: {PRINTS: prints_of(copy, commit, self.code, self.alike)}) if commit else {}
        return _without_lacking({**found, **grown, **alike, "made": copy.made(checked)}, parts)

    def count(self, copy: GitCopy, checked: str, until: str = "") -> Json:
        """The same without how the repo grew: every branch has that by itself."""
        parts = Parts(log, "branch")
        found = self._counted(copy, read_commits(copy), checked, until, parts)[0]
        return _without_lacking(found, parts)

    def _counted(self, copy: GitCopy, every: list[Commit], checked: str, until: str, parts: Parts) -> tuple[Json, frozenset[str]]:
        """The counts, and the commits that AI signed. What is odd in a repo costs the one count that trips over it."""
        commits = in_time(every, until)
        later = {"later": len(every) - len(commits)} if until else {}
        if not commits:
            return {"commits": 0, **later}, frozenset()
        heads = copy.heads_at(until) if until else copy.heads()
        commit = copy.last(checked, until) or commits[0].sha
        seen = parts.take(AI, lambda: self.ai.look(copy, commit, heads, commits), UNSEEN)
        written = listed(commits, seen.signed, self.work)
        counts = {
            **self._history(copy, commit, commits, seen.signed),
            "written_commits": written,
            **parts.fields(WORK, lambda: describe(commits, seen.signed, self.work)),
            **parts.fields(CODE, lambda: count_files(copy, commit, self.code)),
            **seen.found,
            **parts.fields(("tech",), lambda: built_with(copy, commit, self.code.own, self.tech)),
            **parts.fields(("claims",), lambda: {"claims": check_claims(copy, commit, self.claims)}),
            **self._tokens(seen, written, parts),
            "branches": len(heads),
            "tags": copy.tags(until),
            **later,
        }
        return counts, seen.signed

    def _tokens(self, seen: Seen, written: list[Json], parts: Parts) -> Json:
        """A guess from what the work with AI left. Without that there is none, and nobody is said to have signed nothing."""
        if seen is UNSEEN:
            parts.broken |= dict.fromkeys(("tokens", "signed"), parts.broken[AI[0]])
            return {}
        return parts.fields(("tokens",), lambda: {"tokens": estimate(seen.found["papers"], seen.found["log"], written, self.tokens)})

    def _history(self, copy: GitCopy, commit: str, commits: list[Commit], signed: frozenset[str]) -> Json:
        """The one part nothing can do without: how many commits there are, whose, and when."""
        history = summarise(commits, signed, self.history)
        kept = {path for path, _ in copy.files(commit)}
        touched = [[path, count, path in kept] for path, count in history["touched"]]
        return {**history, "touched": touched}
