"""The management report: how a group stands, where its marks go, and who needs help first."""

from __future__ import annotations

from collections.abc import Callable, Sequence
from typing import Final

from app.contracts import Json
from app.enums import DigestName, Picture, Veil
from app.modules.reports.columns import Facts
from app.modules.reports.digests.model import Digest, Mark, Part
from app.modules.reports.digests.read import (
    LEAST,
    Loss,
    band_hue,
    bands_of,
    icon_of,
    losses,
    lost_of,
    mark_of,
    mean_of,
    name_of,
    was_run,
)
from app.modules.reports.digests.work import Pair, ai_dials, by_project, drawn, not_read, read_ones, tools, with_ai
from app.support.projects import project_name
from app.support.say import Say, here

STEPS: Final = 3
"""How many things to do next: more than three is a list, not a plan."""


def group_digest(facts: Facts, say: Say, module: Json) -> Digest:
    learners: list[Json] = module["learners"]
    pairs = read_ones(facts, learners)
    lost = losses(module, learners)
    parts, broken = drawn(
        say,
        {
            **_marks(facts, say, module, lost),
            "dig.days": lambda: by_project(say, module, pairs),
            "dig.ai": lambda: _ai(say, facts, pairs),
            "dig.tools": lambda: tools(say, facts, pairs),
        },
    )
    mean = mean_of(learners)
    return Digest(
        name=DigestName.GROUP,
        key=module["key"],
        title=module["title"],
        about=_about(say, module, learners),
        says=_lead(say, learners, mean),
        more=_dearest(say, lost),
        checked=say("dig.checked", day=say.full_day(here(module.get("updated", "")))) if module.get("updated") else "",
        score=_average(say, module, mean) if learners else None,
        parts=parts,
        left=(*not_read(say, learners, pairs), *broken),
    )


def _about(say: Say, module: Json, learners: Sequence[Json]) -> str:
    projects = len({learner["project"] for learner in learners})
    counted = (say("learners.n", n=len(learners)), say("dig.projects.n", n=projects)) if learners else ()
    return " · ".join(text for text in (module.get("week", ""), *counted) if text)


def _lead(say: Say, learners: Sequence[Json], mean: float) -> str:
    if not learners:
        return say("dig.nobody")
    passed = sum(bool(learner["passed"]) for learner in learners)
    return say("dig.group.lead", mean=say.number(mean * 100), n=passed, all=len(learners))


def _dearest(say: Say, lost: Sequence[Loss]) -> str:
    ran = [loss for loss in lost if loss.ran]
    return say("dig.group.more", item=ran[0].title, n=round(ran[0].lost, 1), people=ran[0].people) if ran else ""


def _average(say: Say, module: Json, mean: float) -> Mark:
    band = next((band for band in bands_of(module) if mean * 100 >= band["min"]), {})
    return Mark("mean", say("chart.mean"), say.number(mean * 100), mean, note=band.get("title", ""), hue=band.get("tone", "grey"))


def _marks(facts: Facts, say: Say, module: Json, lost: Sequence[Loss]) -> dict[str, Callable[[], Part | None]]:
    """The parts that need marks: none of them is there while nobody was checked."""
    learners: list[Json] = module["learners"]
    if not learners:
        return {}
    return {
        "dig.next": lambda: _next(facts, say, learners, lost),
        "chart.strip": lambda: _scale(say, module, learners),
        "dig.facts": lambda: _facts(facts, say, learners),
        "dig.projects": lambda: _projects(say, module, learners),
        "dig.items": lambda: _items(facts, say, learners, lost),
        "dig.help": lambda: _help(facts, say, learners, lost),
    }


def _scale(say: Say, module: Json, learners: Sequence[Json]) -> Part | None:
    ranked = sorted(learners, key=lambda learner: -learner["percent"])
    bands = bands_of(module)
    if not bands:
        return None
    held = {band["title"]: sum(learner["band"] == band["title"] for learner in learners) for band in bands}
    axes = tuple(Mark(band["title"], band["title"], say("dig.people.n", n=held[band["title"]]), band["min"] / 100, hue=band.get("tone", "grey")) for band in bands)
    marks = tuple(
        Mark(
            learner["id"],
            name_of(learner),
            say.number(learner["percent"]),
            learner["percent"] / 100,
            note=learner["band"],
            icon="s-pass" if learner["passed"] else "",
            hue=band_hue(module, learner["band"]),
            repo=learner["repo"],
            href=f"/learner/{learner['id']}",
        )
        for learner in ranked
    )
    most = max(held, key=lambda title: held[title])
    gap = ranked[0]["percent"] - ranked[-1]["percent"]
    says = say("dig.scale.says", n=held[most], all=len(learners), band=most, gap=round(gap, 1)) if len(ranked) > 1 else say("dig.scale.one")
    return Part("people", Picture.SCALE, "people", say("chart.strip"), says, marks, axes)


def _next(facts: Facts, say: Say, learners: Sequence[Json], lost: Sequence[Loss]) -> Part | None:
    """The items that give the most back, and where the average goes with each of them fixed."""
    first = [loss for loss in lost if loss.ran][:STEPS]
    if not first:
        return None
    now = from_ = mean_of(learners)
    marks = []
    for loss in first:
        to = from_ + loss.lost / 100
        note = say("dig.next.note", n=loss.people)
        marks.append(Mark(loss.key, loss.title, say("dig.plus", n=say.number(loss.lost)), to, from_, note, icon_of(facts, loss.key), heat=loss.share))
        from_ = to
    says = say("dig.next.says", n=len(first), a=say.number(now * 100), b=say.number(from_ * 100))
    return Part("next", Picture.STEPS, "route", say("dig.next"), says, tuple(marks))


def _facts(facts: Facts, say: Say, learners: Sequence[Json]) -> Part:
    everyone = len(learners)
    passed = sum(bool(learner["passed"]) for learner in learners)
    needs = [learner for learner in learners if learner["needs"]]
    left = sum(len(learner["needs"]) for learner in learners)
    pairs = read_ones(facts, learners)
    marks = [
        Mark("passed", say("passed"), say("of", a=passed, b=everyone), passed / everyone, note=say("dig.fact.passed.note"), icon="passed", hue="green"),
        Mark("open", say("dig.fact.open"), say.number(left), len(needs) / everyone, note=say("dig.fact.open.note", n=len(needs)), icon="s-partial", hue="tile-pink"),
    ]
    if pairs:
        commits, ai = sum(repo["commits"] for _, repo in pairs), len(with_ai(facts, pairs))
        days = {day for _, repo in pairs for day, *_ in repo["days"]}
        marks += [
            Mark("commits", say("act.commits"), say.number(commits), note=say("dig.fact.commits.note", n=len(days)), icon="commit", hue="tile-sky", counts=Veil.COMMIT),
            Mark("ai", say("dig.fact.ai"), say("of", a=ai, b=len(pairs)), ai / len(pairs), note=say("dig.fact.ai.note"), icon="spark", hue="tile-violet"),
        ]
    return Part("facts", Picture.FACTS, "gauge", say("dig.facts"), "", tuple(marks))


def _items(facts: Facts, say: Say, learners: Sequence[Json], lost: Sequence[Loss]) -> Part | None:
    """From 100 down to the average: each item goes on where the one before it stopped."""
    if not lost:
        return None
    reached, marks = 1.0, []
    for loss in lost:
        to = reached - loss.lost / 100
        note = say("dig.items.note", n=loss.people) if loss.ran else say("dig.items.unrun")
        text = say("dig.minus", n=say.number(loss.lost))
        marks.append(Mark(loss.key, loss.title, text, to, reached, note, icon_of(facts, loss.key), "" if loss.ran else "chart-rest", heat=loss.share))
        reached = to
    first = [loss.title for loss in lost[:2] if loss.ran]
    gone = sum(loss.lost for loss in lost)
    held = sum(loss.lost for loss in lost[:2] if loss.ran)
    says = say("dig.items.says", items=say.names(first), a=say.number(held), b=say.number(gone)) if first else say("dig.items.unrun")
    return Part("items", Picture.STAIRS, "trend", say("dig.items"), says, tuple(marks))


def _help(facts: Facts, say: Say, learners: Sequence[Json], lost: Sequence[Loss]) -> Part | None:
    """People against items: who has not passed first, then who loses the most. An item nobody ran helps nobody choose."""
    ran = [loss for loss in lost if loss.ran]
    if not ran:
        return None
    axes = tuple(Mark(loss.key, loss.title, icon=icon_of(facts, loss.key)) for loss in ran)
    ranked = sorted(learners, key=lambda learner: (bool(learner["passed"]), -sum(lost_of(mark_of(learner, loss.key)) for loss in ran)))
    rows = tuple(
        Mark(
            learner["id"],
            name_of(learner),
            say.number(sum(lost_of(mark_of(learner, loss.key)) for loss in ran)),
            repo=learner["repo"],
            href=f"/learner/{learner['id']}",
            parts=tuple(_cell(say, learner, loss) for loss in ran),
        )
        for learner in ranked
    )
    return Part("help", Picture.GRID, "help", say("dig.help"), _first(say, ranked[0], ran), rows, axes)


def _first(say: Say, learner: Json, ran: Sequence[Loss]) -> str:
    if not learner["passed"]:
        return say("dig.help.open", name=name_of(learner), items=say.names(learner["needs"]))
    dearest = max(ran, key=lambda loss: lost_of(mark_of(learner, loss.key)))
    return say("dig.help.says", name=name_of(learner), item=dearest.title, n=round(lost_of(mark_of(learner, dearest.key)), 1))


def _cell(say: Say, learner: Json, loss: Loss) -> Mark:
    mark = mark_of(learner, loss.key)
    lost = lost_of(mark)
    if mark is None or lost < LEAST:
        return Mark(loss.key, loss.title)
    share = lost / mark["marks"]
    note = "" if was_run(mark) else say("dig.unrun")
    return Mark(loss.key, loss.title, say.number(lost), lost, note=note, heat=share)


def _projects(say: Say, module: Json, learners: Sequence[Json]) -> Part | None:
    groups = {key: [learner for learner in learners if learner["project"] == key] for key in module["projects"]}
    marks = []
    for key, people in groups.items():
        if not people:
            continue
        share = mean_of(people)
        faces = tuple(Mark(one["id"], name_of(one), repo=one["repo"]) for one in people)
        note = say("dig.people.n", n=len(people))
        marks.append(Mark(key, project_name(say, module, key), say.number(share * 100), share, note=note, icon="folder", parts=faces, heat=1 - share))
    if not marks:
        return None
    marks.sort(key=lambda mark: -(mark.value or 0))
    first, last = marks[0], marks[-1]
    says = say("dig.projects.says", a=first.name, b=last.name) if len(marks) > 1 else say("dig.projects.one", a=first.name, n=first.text)
    return Part("projects", Picture.DIALS, "folders", say("dig.projects"), says, tuple(marks))


def _ai(say: Say, facts: Facts, pairs: Sequence[Pair]) -> Part | None:
    dials = ai_dials(say, facts, pairs)
    if not dials:
        return None
    says = [say("dig.ai.says", n=len(with_ai(facts, pairs)), all=len(pairs))]
    says += [say("dig.ai.kept", share=dial.text) for dial in dials if dial.key == "followed"]
    return Part("ai", Picture.DIALS, "spark", say("dig.ai"), " ".join(says), tuple(dials))
