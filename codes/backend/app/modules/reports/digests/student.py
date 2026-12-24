"""The student report: where one person stands, what went well, and what to fix first. Nobody else is in it."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Final

from app.contracts import Json
from app.enums import DigestName, Habit, Picture, ProofKind, Status
from app.modules.reports.columns import Facts
from app.modules.reports.digests.model import Digest, Mark, Part
from app.modules.reports.digests.read import (
    Loss,
    band_hue,
    bands_of,
    icon_of,
    losses,
    mark_of,
    name_of,
    reasons,
    total_of,
)
from app.modules.reports.digests.work import Pair, by_kind, drawn, read_ones
from app.modules.reports.sets.ai import rules_kept
from app.support.projects import project_name
from app.support.say import Say, here

LINES: Final = 3
"""Reasons shown for one item. The learner page has them all."""
LONG: Final = 120
"""Letters of a reason before it is cut."""
FIRST: Final = 3
HABIT: Final = 0.8
"""From this share on, a habit went well."""
ENOUGH: Final = 5
"""Commits it takes to call something a habit."""
STREAK: Final = 3
HABIT_ICON: Final = {Habit.TYPED: "tag", Habit.SMALL: "commit", Habit.TESTED: "it-test", Habit.WRITTEN: "paper"}


def student_digest(facts: Facts, say: Say, module: Json, learner: Json) -> Digest:
    lost = losses(module, [learner])
    pair = next(iter(read_ones(facts, [learner])), None)
    parts, broken = drawn(
        say,
        {
            "dig.place": lambda: _place(say, module, learner),
            "dig.well": lambda: _well(facts, say, module, learner, pair),
            "dig.climb": lambda: _climb(facts, say, module, learner, lost),
            "dig.fix": lambda: _fixes(facts, say, learner, lost),
            "dig.days": lambda: by_kind(say, pair[1]) if pair else None,
            "dig.tested": lambda: _tested(say, facts, learner),
            "dig.my.ai": lambda: _ai(say, facts, pair) if pair else None,
        },
    )
    return Digest(
        name=DigestName.STUDENT,
        key=learner["id"],
        title=name_of(learner),
        about=" · ".join(text for text in (project_name(say, module, learner["project"]), learner.get("branch"), module["title"], module.get("week", "")) if text),
        says=say("dig.student.lead", a=say.number(learner["earned"]), b=say.number(total_of([learner]))),
        more=_ahead(say, module, learner),
        checked=say("dig.checked", day=say.full_day(here(module.get("updated", "")))) if module.get("updated") else "",
        score=Mark(
            "mean",
            say("marks"),
            say.number(learner["percent"]),
            learner["percent"] / 100,
            note=learner["band"],
            hue=band_hue(module, learner["band"]),
        ),
        repo=learner["repo"],
        parts=parts,
        left=(*(() if pair else (say("dig.left.mine"),)), *broken),
    )


def _next_band(module: Json, learner: Json) -> Json | None:
    above = [band for band in bands_of(module) if band["min"] > learner["percent"]]
    return above[-1] if above else None


def _ahead(say: Say, module: Json, learner: Json) -> str:
    band = _next_band(module, learner)
    if band is None:
        return say("dig.student.top", band=learner["band"])
    return say("dig.student.ahead", band=band["title"], n=round(band["min"] - learner["percent"], 1))


def _place(say: Say, module: Json, learner: Json) -> Part:
    axes = tuple(Mark(band["title"], band["title"], say("dig.from", n=band["min"]), band["min"] / 100, hue=band.get("tone", "grey")) for band in bands_of(module))
    own = Mark(
        learner["id"],
        name_of(learner),
        say.number(learner["percent"]),
        learner["percent"] / 100,
        note=learner["band"],
        hue=band_hue(module, learner["band"]),
        repo=learner["repo"],
    )
    return Part("place", Picture.SCALE, "target", say("dig.place"), _ahead(say, module, learner), (own,), axes)


def _well(facts: Facts, say: Say, module: Json, learner: Json, pair: Pair | None) -> Part | None:
    """Items with full marks, then habits that show in the history."""
    tiles = []
    for item in module["scoring"]["items"]:
        mark = mark_of(learner, item["key"])
        if mark and mark["status"] == Status.PASS:
            text = say("of", a=say.number(mark["earned"]), b=say.number(mark["marks"]))
            tiles.append(Mark(item["key"], item["title"], text, 1, note=say("dig.well.full"), icon=icon_of(facts, item["key"]), hue="green"))
    full = [tile.name for tile in tiles]
    tiles += _habits(say, pair[1]) if pair else []
    if not tiles:
        return None
    says = say("dig.well.says", items=say.names(full)) if full else say("dig.well.habits")
    return Part("well", Picture.TILES, "star", say("dig.well"), says, tuple(tiles))


def _habits(say: Say, repo: Json) -> list[Mark]:
    found = []
    for habit in Habit if repo["commits"] >= ENOUGH else ():
        count = repo["habits"].get(habit, 0)
        share = count / repo["commits"]
        if share >= HABIT:
            note = say("act.habit.n", n=count, all=repo["commits"])
            found.append(Mark(habit, say(f"act.habit.{habit}"), say.percent(share), share, note=note, icon=HABIT_ICON[habit], hue="tile-sky"))
    if repo["streak"] >= STREAK:
        found.append(Mark("streak", say("dig.well.streak"), say.number(repo["streak"]), note=say("dig.well.streak.note"), icon="fire", hue="tile-peach"))
    return found


def _climb(facts: Facts, say: Say, module: Json, learner: Json, lost: Sequence[Loss]) -> Part | None:
    """From the marks of today up to 100, the item that gives the most back first."""
    if not lost:
        return None
    start = reached = learner["percent"] / 100
    marks = []
    for loss in lost:
        to = min(1.0, reached + loss.lost / 100)
        note = "" if loss.ran else say("dig.unrun")
        text = say("dig.plus", n=say.number(loss.lost))
        marks.append(Mark(loss.key, loss.title, text, to, reached, note, icon_of(facts, loss.key), "" if loss.ran else "chart-rest", heat=loss.share))
        reached = to
    axes = tuple(
        Mark(band["title"], band["title"], say.number(band["min"]), band["min"] / 100, hue=band.get("tone", "grey"))
        for band in reversed(bands_of(module))
        if band["min"] / 100 > start
    )
    first = next((loss for loss in lost if loss.ran), None)
    if first:
        says = say("dig.climb.says", item=first.title, n=round(first.lost, 1), to=say.number((start + first.lost / 100) * 100))
    else:
        says = say("dig.climb.unrun", items=say.names([loss.title for loss in lost]))
    return Part("climb", Picture.STAIRS, "trend", say("dig.climb"), says, tuple(marks), axes)


def _fixes(facts: Facts, say: Say, learner: Json, lost: Sequence[Loss]) -> Part | None:
    """What a person can win back. An item that was not run gives nothing to fix."""
    open_ = [loss for loss in lost if loss.ran]
    if not open_:
        return None
    marks = tuple(_fix(facts, say, learner, loss) for loss in open_)
    first = open_[:FIRST]
    says = say("dig.fix.says", n=len(first), a=say.number(sum(one.lost for one in first)), b=say.number(sum(one.lost for one in open_)))
    return Part("fix", Picture.FIXES, "rule", say("dig.fix"), says, marks)


def _fix(facts: Facts, say: Say, learner: Json, loss: Loss) -> Mark:
    mark = mark_of(learner, loss.key) or {"earned": 0, "marks": loss.marks, "detail": ""}
    found = reasons(learner, loss.item)
    more = len(found) - LINES
    lines = [Mark(f"{index}", name, _short(text)) for index, (name, text) in enumerate(found[:LINES])]
    if more > 0:
        lines.append(Mark("more", "", say("dig.fix.more", n=more)))
    return Mark(
        loss.key,
        loss.title,
        say("of", a=say.number(mark["earned"]), b=say.number(mark["marks"])),
        mark["earned"] / mark["marks"] if mark["marks"] else 0,
        note=say("dig.plus", n=say.number(loss.lost)),
        icon=icon_of(facts, loss.key),
        heat=loss.share,
        href=f"/learner/{learner['id']}?tab=marks",
        parts=tuple(lines),
    )


def _short(text: str) -> str:
    """A reason cut at the end of a word."""
    return text if len(text) <= LONG else f"{text[:LONG].rsplit(' ', 1)[0].rstrip(',;:')}…"


def _tested(say: Say, facts: Facts, learner: Json) -> Part | None:
    """What the check could count: tests that pass, code they cover, parts of the documents."""
    runs = learner["checks"].get("test", {}).get("items") or []
    passed, failed = (sum(run.get(key) or 0 for run in runs) for key in ("passed", "failed"))
    covered = [run["coverage"] for run in runs if run.get("coverage") is not None]
    kept, missed = rules_kept(learner, facts.instructions)
    dials = []
    if passed + failed:
        share = passed / (passed + failed)
        note = say("dig.tested.pass.note", a=passed, b=passed + failed)
        dials.append(Mark("pass", say("dig.tested.pass"), say.percent(share), share, note=note, icon="it-test", hue="chart-2"))
    if covered:
        share = sum(covered) / len(covered) / 100
        dials.append(Mark("cover", say("coverage"), say.percent(share), share, note=say("dig.tested.cover.note"), icon="target", hue="chart-4"))
    if kept + missed:
        share = kept / (kept + missed)
        dials.append(Mark("rules", say("ai.followed"), say.percent(share), share, note=say("ai.followed.note", a=kept, b=kept + missed), icon="rule", hue="chart-6"))
    if not dials:
        return None
    says = say("dig.tested.says", n=passed) if passed else say("dig.tested.none")
    return Part("tested", Picture.DIALS, "it-test", say("dig.tested"), says, tuple(dials))


def _ai(say: Say, facts: Facts, pair: Pair) -> Part | None:
    """How much of the work AI signed, what was asked of it, and each tool with its surest proof."""
    _, repo = pair
    signed, commits = repo["signed"], repo["commits"]
    tiles = [Mark("signed", say("ai.signed"), say.percent(signed / commits), signed / commits, note=say("ai.signed.note", a=signed, b=commits), icon="commit", hue="chart-6")]
    asked, helpers = (repo.get("log", {}).get(key, 0) for key in ("asked", "helpers"))
    if asked:
        tiles.append(Mark("asked", say("ai.asked"), say.number(asked), note=say("ai.asked.note", n=helpers) if helpers else "", icon="question", hue="tile-sky"))
    names = []
    for found in repo.get("tools", []):
        tool = facts.tools[found["key"]]
        proof = min(found["proofs"], key=lambda one: list(ProofKind).index(ProofKind(one["kind"])), default=None)
        note = say(f"act.proof.{proof['kind']}.n", n=proof["count"]) if proof else ""
        names.append(tool["name"])
        tiles.append(Mark(found["key"], tool["name"], note=note, icon=tool["icon"], hue="tile-violet"))
    says = say("dig.my.ai.says", tools=say.names(names)) if names else say("dig.my.ai.none")
    return Part("ai", Picture.TILES, "spark", say("dig.my.ai"), says, tuple(tiles))
