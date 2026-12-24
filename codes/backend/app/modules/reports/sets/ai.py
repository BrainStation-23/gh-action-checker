"""What a repo shows of the work with AI: tools, models, a guess at the tokens, instructions kept, and claims that do not hold."""

from __future__ import annotations

from collections.abc import Collection, Iterator
from typing import Final

from app.contracts import Json
from app.enums import ClaimKind, ColumnKind, ColumnTotal, LogEvent, ModelSource, ProofKind, Status, Strength, ToolKind
from app.modules.reports.columns import Column, Facts, Labels, Report, Row, choice, number, percent, text
from app.modules.reports.sets.base import REPO, WHO, learners, named, share, tool_names, who, who_cells

MISSED: Final = frozenset({Status.FAIL, Status.MISSING, Status.PARTIAL})


def _tool_rows(facts: Facts) -> Iterator[Row]:
    for module, learner, repo in learners(facts):
        for one in repo.get("tools", []):
            for proof in one["proofs"]:
                yield {
                    **who_cells(module, learner),
                    "tool": one["key"],
                    "role": facts.tools[one["key"]]["kind"],
                    "sure": one.get("strength"),
                    "proof": proof["kind"],
                    "count": proof["count"],
                    "since": proof["since"] or None,
                    "sample": ", ".join(proof["samples"]),
                }


def _tool_labels(facts: Facts) -> dict[str, Labels]:
    return {
        **who(facts),
        "tool": tool_names(facts),
        "role": named(facts, "act.tool.", ToolKind),
        "proof": named(facts, "act.proof.", ProofKind),
        "sure": _strengths(facts),
    }


def _strengths(facts: Facts) -> Labels:
    return named(facts, "ai.strength.", Strength)


def _work_cells(repo: Json) -> Row:
    """How far the work with a method got, and what its log wrote down of the talk and the price."""
    kinds, boxes, spent = repo.get("log", {}).get("kinds", {}), repo.get("boxes", {}), repo.get("spent", {})
    road: Json = next(iter(repo.get("stages", [])), {})
    billed = bool(spent.get("stages"))
    return {
        "sure": repo.get("surest") or None,
        "ways": len(repo["ways"]) if "ways" in repo else None,
        "approvals": kinds.get(LogEvent.APPROVAL, 0) if "log" in repo else None,
        "questions": kinds.get(LogEvent.QUESTION, 0) if "log" in repo else None,
        "staged": road.get("done"),
        "stages": road.get("of"),
        "ticked": boxes.get("done") if boxes.get("of") else None,
        "boxes": boxes.get("of") or None,
        "recorded": spent["input"] + spent["output"] if billed else None,
        "price": spent["cost"] if billed else None,
        "place": repo.get("place", {}).get("branch") or None,
    }


def rules_kept(learner: Json, checks: Collection[str]) -> tuple[int, int]:
    """How many of the instructions a learner's repo keeps and misses, by the parts of the checks that read them."""
    found = [part["status"] for check in checks for part in learner["checks"].get(check, {}).get("items") or []]
    return found.count(Status.PASS), sum(status in MISSED for status in found)


def _ai_rows(facts: Facts) -> Iterator[Row]:
    for module, learner, repo in learners(facts):
        log, claims, tokens = repo.get("log", {}), repo.get("claims", {}), repo.get("tokens", {})
        kept, missed = rules_kept(learner, facts.instructions)
        yield {
            **who_cells(module, learner),
            **_work_cells(repo),
            "hinted": [one["key"] for one in repo.get("tools", []) if one.get("strength") == Strength.HINT],
            "maker": sorted({one["maker"] for one in repo.get("models", []) if one["source"] != ModelSource.MENTION}),
            "signed": repo.get("signed"),
            "share": share(repo["signed"], repo["commits"]) if "signed" in repo else None,
            "asked": log.get("asked"),
            "helpers": log.get("helpers"),
            "papers": repo.get("papers", {}).get("lines"),
            "least": tokens.get("least"),
            "most": tokens.get("most"),
            "kept": kept,
            "missed": missed,
            "followed": share(kept, kept + missed),
            "claims": claims.get("checked"),
            "wrong": claims.get("wrong"),
        }


def _maker_names(facts: Facts) -> Labels:
    return {key: maker["name"] for key, maker in facts.makers.items()}


def _model_rows(facts: Facts) -> Iterator[Row]:
    for module, learner, repo in learners(facts):
        for one in repo.get("models", []):
            yield {
                **who_cells(module, learner),
                "named": one["model"],
                "maker": one["maker"],
                "source": one["source"],
                "sure": one.get("strength"),
                "count": one["count"],
                "sample": ", ".join(one["samples"]),
            }


def _claim_rows(facts: Facts) -> Iterator[Row]:
    for module, learner, repo in learners(facts):
        for one in repo.get("claims", {}).get("list", []):
            yield {**who_cells(module, learner), "claim": one["kind"], "said": one["said"], "file": one["file"], "line": one["line"]}


AI: Final = Report(
    (
        *WHO,
        choice("assistant"),
        choice("model"),
        choice("maker", shown=False),
        choice("method"),
        choice("sure"),
        number("ways", total=ColumnTotal.NONE),
        choice("hinted", shown=False),
        number("signed"),
        percent("share", shown=False),
        number("asked"),
        number("approvals"),
        number("questions", shown=False),
        number("helpers", shown=False),
        number("staged"),
        number("stages", shown=False),
        number("ticked"),
        number("boxes", shown=False),
        number("papers", shown=False),
        number("least"),
        number("most"),
        number("recorded", shown=False),
        number("price", shown=False),
        number("kept", shown=False),
        number("missed"),
        percent("followed"),
        number("claims", shown=False),
        number("wrong"),
        text("place", shown=False),
        REPO,
    ),
    _ai_rows,
    lambda facts: {**who(facts), "maker": _maker_names(facts), "hinted": tool_names(facts), "sure": _strengths(facts)},
    "-most",
)
MODELS: Final = Report(
    (*WHO, choice("named"), choice("maker"), choice("sure"), choice("source"), number("count"), text("sample", wide=True), REPO),
    _model_rows,
    lambda facts: {
        **who(facts),
        "maker": _maker_names(facts),
        "source": named(facts, "ai.source.", ModelSource),
        "sure": _strengths(facts),
    },
    "learner",
)
CLAIMS: Final = Report(
    (*WHO, choice("claim"), text("said", wide=True), choice("file"), number("line", total=ColumnTotal.NONE), REPO),
    _claim_rows,
    lambda facts: {**who(facts), "claim": named(facts, "ai.claim.", ClaimKind)},
    "learner",
)
TOOLS: Final = Report(
    (
        *WHO,
        choice("tool"),
        choice("role"),
        choice("sure"),
        choice("proof"),
        number("count"),
        Column("since", ColumnKind.DAY),
        text("sample", wide=True),
        REPO,
    ),
    _tool_rows,
    _tool_labels,
    "learner",
)
