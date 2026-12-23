"""What every report starts from: who a row is about, and how its choices are named."""

from __future__ import annotations

from collections.abc import Iterable, Iterator, Mapping
from typing import Final

from app.contracts import Json
from app.enums import ModelSource, Strength, ToolKind
from app.modules.reports.columns import Facts, Labels, Row, choice, number, text
from app.modules.reports.files.sheet import NO, YES
from app.support.projects import project_name
from app.support.say import Say


def yes(value: object) -> str:
    return YES if value else NO


def learners(facts: Facts) -> Iterator[tuple[Json, Json, Json]]:
    """Each learner with the module they are in and their repo's counts, empty while the repo was not read."""
    for module in facts.modules:
        for learner in module["learners"]:
            yield module, learner, facts.repos.get(learner["id"], {})


def named(facts: Facts, prefix: str, values: Iterable[str]) -> Labels:
    return {value: facts.words.get(f"{prefix}{value}", value) for value in values}


def who(facts: Facts) -> dict[str, Labels]:
    """Somebody who is in two modules has a line for each, so there the module stands behind the name."""
    several = len(facts.modules) > 1
    return {
        "learner": {learner["id"]: f"{learner['name']} · {module['title']}" if several else learner["name"] for module, learner, _ in learners(facts)},
        "module": {module["key"]: module["title"] for module in facts.modules},
    }


def yes_no(facts: Facts, *keys: str) -> dict[str, Labels]:
    return {key: named(facts, "rep.", (YES, NO)) for key in keys}


def tool_names(facts: Facts) -> Labels:
    return {key: tool["name"] for key, tool in facts.tools.items()}


def tech_names(facts: Facts) -> Labels:
    return {key: tech["name"] for key, tech in facts.techs.items()}


def stack_names(facts: Facts) -> Labels:
    """The stacks that were checked, then everything else the repos are built with."""
    checked = {one["stack"] for _, learner, _ in learners(facts) for one in learner["stacks"]}
    names = tech_names(facts)
    return {key: names[key] for key in sorted(checked)} | names


def who_cells(module: Json, learner: Json) -> Row:
    return {"learner": learner["id"], "module": module["key"], "repo": learner["repo"]}


def tools_of(repo: Json, tools: Mapping[str, Json], kind: ToolKind) -> list[str]:
    """The tools of a kind that more than a hint speaks for."""
    return [one["key"] for one in repo.get("tools", []) if tools[one["key"]]["kind"] == kind and one.get("strength") != Strength.HINT]


def share(part: int, whole: int) -> float | None:
    return round(part / whole * 100, 1) if whole else None


def models_of(repo: Json) -> list[str]:
    """The models a repo ran, by the surest sign it has: a signed commit or a bill in the log, then a tool's settings."""
    for sources in ({ModelSource.SIGNED, ModelSource.LOG}, {ModelSource.SETUP}):
        found = [one["model"] for one in repo.get("models", []) if one["source"] in sources]
        if found:
            return list(dict.fromkeys(found))
    return []


def about_learners(facts: Facts) -> dict[str, Row]:
    """What a report can be narrowed by whatever its rows are: the learner's project, branch, stack, tools and outcome.
    Every module has a project-1, so a project is told with its module."""
    return {
        learner["id"]: {
            "project": f"{module['key']}/{learner['project']}",
            "checked": learner.get("branch") or None,
            "stack": list(dict.fromkeys([*(one["stack"] for one in learner["stacks"]), *(one["key"] for one in facts.built.get(learner["id"], []))])),
            "assistant": tools_of(repo, facts.tools, ToolKind.ASSISTANT),
            "method": tools_of(repo, facts.tools, ToolKind.METHOD),
            "model": models_of(repo),
            "band": learner["band"],
            "passed": yes(learner["passed"]),
        }
        for module, learner, repo in learners(facts)
    }


def about_labels(facts: Facts) -> dict[str, Labels]:
    say = Say(facts.words, facts.lang)
    return {
        **who(facts),
        **yes_no(facts, "passed"),
        "project": {f"{module['key']}/{key}": project_name(say, module, key) for module in facts.modules for key in module["projects"]},
        "band": {band["title"]: band["title"] for module in facts.modules for band in module["scoring"]["bands"]},
        "stack": stack_names(facts),
        "assistant": tool_names(facts),
        "method": tool_names(facts),
    }


WHO: Final = (choice("learner"), choice("module", shown=False))
REPO: Final = text("repo", shown=False)
CHANGED: Final = (number("added"), number("removed"))
ABOUT: Final = tuple(choice(key, shown=False) for key in ("project", "checked", "stack", "assistant", "method", "model", "band", "passed"))
