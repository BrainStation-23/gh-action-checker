"""The parts both drawn reports share: work over the days, and the work with AI."""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from typing import Final

from app.contracts import Json
from app.enums import CommitKind, Picture, Strength, ToolKind, Veil
from app.modules.reports.columns import Facts
from app.modules.reports.digests.model import Mark, Part
from app.modules.reports.digests.read import REST, Work, columns, hue_at, hues, name_of, work_of
from app.modules.reports.sets.ai import rules_kept
from app.modules.reports.sets.base import tools_of
from app.support.journal import Journal
from app.support.parts import Parts
from app.support.projects import project_name
from app.support.say import Say

READY: Final = "ready"
KIND_HUES: Final = dict(zip(CommitKind, (*(f"chart-{index}" for index in range(1, 7)), REST), strict=True))
"""The colours the other pages give a kind of commit."""
type Pair = tuple[Json, Json]
"""A learner and what their git history says."""
log = Journal("reports")


def read_ones(facts: Facts, learners: Sequence[Json]) -> list[Pair]:
    """The learners whose git history was read and holds a commit."""
    pairs = [(learner, facts.repos.get(learner["id"], {})) for learner in learners]
    return [(learner, repo) for learner, repo in pairs if repo.get("state") == READY and repo.get("commits")]


def not_read(say: Say, learners: Sequence[Json], pairs: Sequence[Pair]) -> tuple[str, ...]:
    missing = len(learners) - len(pairs)
    return (say("dig.left.git", n=missing),) if missing else ()


def drawn(say: Say, made: Mapping[str, Callable[[], Part | None]]) -> tuple[tuple[Part, ...], tuple[str, ...]]:
    """The parts that could be drawn, by the word that names each, and a line on those that could not."""
    parts = Parts(log, "digest")
    found = [parts.take((title,), make, None) for title, make in made.items()]
    lost = parts.broken
    left = (say("dig.left.broken", parts=say.names([say(title) for title in lost]), number=next(iter(lost.values()))),) if lost else ()
    return tuple(part for part in found if part), left


def by_project(say: Say, module: Json, pairs: Sequence[Pair]) -> Part | None:
    """Commits of the group over time, in the colours of its projects."""
    work = work_of((day, learner["project"], commits) for learner, repo in pairs for day, commits, *_ in repo["days"])
    if not work:
        return None
    held = {learner["project"] for learner, _ in pairs}
    keys = [key for key in module["projects"] if key in held]
    axes = [Mark(key, project_name(say, module, key), hue=hue_at(index)) for index, key in enumerate(keys)]
    days = len({day for _, repo in pairs for day, *_ in repo["days"]})
    title = "dig.weeks" if work.weeks else "dig.days"
    return Part("days", Picture.COLUMNS, "calendar", say(title), _busiest(say, work, days), columns(say, work, axes), tuple(axes), Veil.COMMIT)


def _busiest(say: Say, work: Work, days: int) -> str:
    total = sum(count.total() for _, count in work.stretches)
    day = say.day(work.busiest, "dig.months")
    if days == 1:
        return say("dig.days.one", n=total, day=day)
    says = "dig.days.says"
    if work.weeks:
        says = "dig.stretch.says" if work.weeks > 1 else "dig.weeks.says"
    return say(says, n=total, days=say("dig.days.n", n=days), day=day, weeks=work.weeks)


def by_kind(say: Say, repo: Json) -> Part | None:
    """One person's commits over time, in the colours of what they were for."""
    work = work_of((day, kind, count) for day, kinds in repo.get("dayKinds", []) for kind, count in kinds.items())
    if not work:
        return None
    axes = [Mark(kind, say(f"act.kind.{kind}"), hue=hue) for kind, hue in KIND_HUES.items() if repo["kinds"].get(kind)]
    says = _busiest(say, work, len(repo["days"]))
    title = "dig.my.weeks" if work.weeks else "dig.my.days"
    return Part("days", Picture.COLUMNS, "calendar", say(title), says, columns(say, work, axes), tuple(axes), Veil.COMMIT)


def _dial(say: Say, key: str, icon: str, hue: str, had: int, whole: int, told: int | None = None) -> Mark | None:
    """A share as a ring. `told` is the count its note names, when that is not what it had."""
    if not whole:
        return None
    note = say(f"{key}.note", a=had if told is None else told, b=whole)
    return Mark(key.rpartition(".")[2], say(key), say.percent(had / whole), had / whole, note=note, icon=icon, hue=hue)


def ai_dials(say: Say, facts: Facts, pairs: Sequence[Pair]) -> list[Mark]:
    """Commits signed by AI, instructions followed, and claims of the documents that hold."""
    signed, commits = (sum(repo[key] for _, repo in pairs) for key in ("signed", "commits"))
    rules = [rules_kept(learner, facts.instructions) for learner, _ in pairs]
    kept, missed = sum(one[0] for one in rules), sum(one[1] for one in rules)
    checked, wrong = (sum(repo.get("claims", {}).get(key, 0) for _, repo in pairs) for key in ("checked", "wrong"))
    dials = (
        _dial(say, "ai.signed", "commit", "chart-6", signed, commits),
        _dial(say, "ai.followed", "rule", "chart-2", kept, kept + missed),
        _dial(say, "ai.right", "passed", "chart-4", checked - wrong, checked, wrong),
    )
    return [dial for dial in dials if dial]


def with_ai(facts: Facts, pairs: Sequence[Pair]) -> list[Pair]:
    return [(learner, repo) for learner, repo in pairs if tools_of(repo, facts.tools, ToolKind.ASSISTANT)]


def tools(say: Say, facts: Facts, pairs: Sequence[Pair]) -> Part | None:
    """Which repo shows which AI tool: a ring for each tool, a piece of it for each person."""
    rings = []
    for key, tool in facts.tools.items():
        has = [any(one["key"] == key and one.get("strength") != Strength.HINT for one in repo.get("tools", [])) for _, repo in pairs]
        if not any(has):
            continue
        people = tuple(Mark(learner["id"], name_of(learner), value=int(one)) for (learner, _), one in zip(pairs, has, strict=True))
        text = say("of", a=sum(has), b=len(has))
        rings.append(Mark(key, tool["name"], text, sum(has) / len(has), icon=tool["icon"], parts=people))
    if not rings:
        return None
    rings.sort(key=lambda ring: -(ring.value or 0))
    wheel = hues()
    colored = tuple(_colored(ring, wheel[index % len(wheel)]) for index, ring in enumerate(rings))
    first = colored[0]
    says = say("dig.tools.says", tool=first.name, a=sum(int(one.value or 0) for one in first.parts), b=len(first.parts))
    return Part("tools", Picture.HOLDERS, "spark", say("dig.tools"), says, colored)


def _colored(ring: Mark, hue: str) -> Mark:
    return Mark(ring.key, ring.name, ring.text, ring.value, icon=ring.icon, hue=hue, parts=ring.parts)
