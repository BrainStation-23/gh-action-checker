"""The result of one learner, or of many, as a document."""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from typing import Final

from app.contracts import Json
from app.enums import Status
from app.modules.reports.digests.read import LEAST, lost_of, mark_of, mean_of
from app.modules.reports.documents.everyone import EVERY
from app.modules.reports.documents.model import Block, Cell, Document, Grid, Item, Split, Tab, Text
from app.support.projects import project_name
from app.support.say import Say, here

HUE: Final[Mapping[str, str]] = {Status.PASS: "green", Status.PARTIAL: "amber", Status.FAIL: "red"}
NONE: Final = "-"
DASHES: Final = re.compile("-{2,}")


@dataclass(frozen=True, slots=True)
class Group:
    """The learners of a file, and what is needed to speak of them."""

    say: Say
    module: Json
    learners: Sequence[Json]
    techs: Mapping[str, Json]
    built: Mapping[str, list[Json]]

    @property
    def items(self) -> list[Json]:
        return list(self.module["scoring"]["items"])

    @property
    def is_joined(self) -> bool:
        return bool(self.module["key"] == EVERY)

    def mark(self, learner: Json, item: Json) -> Json:
        return mark_of(learner, item["key"]) or {"status": Status.NA, "earned": 0, "marks": item["marks"], "detail": ""}

    def status(self, key: str) -> str:
        return str(self.module["scoring"]["statuses"][key]["title"])

    def category(self, item: Json) -> str:
        return str(self.module["scoring"]["categories"].get(item["category"], {}).get("title", item["category"]))

    def result(self, learner: Json) -> str:
        return self.say("passed" if learner["passed"] else "notyet")

    def project(self, learner: Json) -> str:
        return str(learner["project"]) if self.is_joined else project_name(self.say, self.module, learner["project"])

    def branch(self, learner: Json) -> str:
        """With every module as one there is a branch for each."""
        return "" if self.is_joined else str(learner.get("branch") or "")

    def stacks(self, learner: Json) -> str:
        shown = [one["key"] for key in learner.get("ids", [learner["id"]]) for one in self.built.get(key, ())]
        keys = dict.fromkeys([*(part["stack"] for part in learner["stacks"]), *shown])
        return ", ".join(str(self.techs.get(key, {}).get("name", key)) for key in keys)

    def part(self, test: Json) -> str:
        return str(test.get("name") or "") if self.is_joined else f"{test.get('stack') or ''} · {test.get('path') or ''}"


def results(group: Group) -> Document:
    say, module, learners = group.say, group.module, group.learners
    one = learners[0] if len(learners) == 1 else None
    title = str(one["name"]) if one else say("export.title", module=module["title"], n=len(learners))
    checked = say("checked", when=say.moment(here(module["updated"]))) if module["updated"] else ""
    about = Text("meta", _joined((module["title"], module["week"], checked)))
    told = _learner(group, one) if one else _everyone(group)
    own = DASHES.sub("-", f"{module['key']}-{str(one['id']).partition('--')[2]}-report") if one else f"{module['key']}-{len(learners)}-reports"
    return Document(own, title, [about, *told], [_summary(group), _marks(group), *_tests(group)])


def _joined(parts: Iterable[object]) -> str:
    return " · ".join(str(part) for part in parts if part)


def _reasons(mark: Json) -> list[str]:
    return [one.strip() for one in str(mark.get("detail") or "").split("; ") if one.strip()]


def _tests_of(learner: Json) -> list[Json]:
    return list(learner["checks"].get("test", {}).get("items") or ())


def _everyone(group: Group) -> list[Block]:
    say, learners = group.say, group.learners
    shares = [_share(group, item) for item in group.items]
    return [
        Text("h1", say("export.summary")),
        Text("p", say("export.line", a=sum(bool(learner["passed"]) for learner in learners), b=len(learners), mean=mean_of(learners) * 100)),
        Grid(
            [say("learner"), say("marks"), say("result"), say("needs.head")],
            [[learner["name"], say.percent(learner["percent"] / 100), group.result(learner), ", ".join(learner["needs"]) or NONE] for learner in learners],
            (34, 16, 16, 34),
            tinted=2,
            hues=["green" if learner["passed"] else "red" for learner in learners],
            barred=1,
            shares=[learner["percent"] / 100 for learner in learners],
        ),
        Text("h3", say("marks")),
        Grid(
            [say("item"), say("category"), say("marks")],
            [[item["title"], group.category(item), say.percent(share)] for item, share in zip(group.items, shares, strict=True)],
            (40, 24, 36),
            barred=2,
            shares=shares,
        ),
        *(block for learner in learners for block in (Split(), Text("h1", learner["name"]), *_learner(group, learner))),
    ]


def _share(group: Group, item: Json) -> float:
    """What the people of this file earned of an item together, from 0 to 1."""
    marks = [group.mark(learner, item) for learner in group.learners]
    whole = sum(mark["marks"] for mark in marks)
    return float(sum(mark["earned"] for mark in marks) / whole) if whole else 0.0


def _learner(group: Group, learner: Json) -> list[Block]:
    say = group.say
    commit = f" @ {learner['commit']}" if learner.get("commit") else ""
    return [
        Text("p", _joined((group.result(learner), say.percent(learner["percent"] / 100), say("marks.of", a=learner["earned"], b=learner["total"]), learner["band"]))),
        *([Text("p", say("needs", list=say.names(learner["needs"])))] if learner["needs"] else []),
        Text("meta", _joined((group.project(learner), group.branch(learner)))),
        Text("meta", f"{learner['repo']}{commit}"),
        Text("meta", f"{say('stack')}: {group.stacks(learner) or NONE}"),
        *_fixes(group, learner),
        Text("h3", say("marks")),
        _marks_of(group, learner),
        *_tested(group, learner),
    ]


def _fixes(group: Group, learner: Json) -> list[Block]:
    """What to fix, the most marks first. An item that was not run is left out: the learner cannot win it back."""
    say = group.say
    marks = [(item, mark) for item in group.items if (mark := group.mark(learner, item))["status"] != Status.NA and lost_of(mark) >= LEAST]
    marks.sort(key=lambda pair: -lost_of(pair[1]))
    lines = [Item(say.digits(f"{place}."), f"{item['title']}: {say('winback', n=lost_of(mark))}", "; ".join(_reasons(mark))) for place, (item, mark) in enumerate(marks, 1)]
    return [Text("h3", say("report.fix")), *lines] if lines else []


def _marks_of(group: Group, learner: Json) -> Grid:
    say = group.say
    marks = [group.mark(learner, item) for item in group.items]
    return Grid(
        [say("item"), say("category"), say("result"), say("marks")],
        [
            [item["title"], group.category(item), group.status(mark["status"]), say("of", a=mark["earned"], b=mark["marks"]) if mark["marks"] else NONE]
            for item, mark in zip(group.items, marks, strict=True)
        ],
        (38, 24, 18, 20),
        tinted=2,
        hues=[HUE.get(mark["status"], "grey") for mark in marks],
        barred=3,
        shares=[mark["earned"] / mark["marks"] if mark["marks"] else 0 for mark in marks],
    )


def _tested(group: Group, learner: Json) -> list[Block]:
    say, tests = group.say, _tests_of(learner)
    if not tests:
        return []

    def count(value: float | None) -> str:
        return NONE if value is None else say.number(value)

    rows = [
        [
            group.part(test),
            group.status(test["status"]),
            *(count(test.get(key)) for key in ("passed", "failed", "skipped")),
            NONE if test.get("coverage") is None else say.percent(test["coverage"] / 100),
        ]
        for test in tests
    ]
    head = [say(key) for key in ("part", "result", "test.passed", "test.failed", "test.skipped", "coverage")]
    return [Text("h3", say("report.tests")), Grid(head, rows, (30, 16, 12, 12, 14, 16), tinted=1, hues=[HUE.get(test["status"], "grey") for test in tests])]


def _figure(mark: Json, value: float) -> Cell:
    """A cell stays empty where the mark weighs nothing: a 0 would pull down an average worked out in the sheet."""
    return round(value, 1) if mark["marks"] else None


def _summary(group: Group) -> Tab:
    say, items = group.say, group.items
    head = [
        *(say("learner"), say("result"), f"{say('marks')} %", say("band"), say("needs.head")),
        *(f"{item['title']} ({say.number(item['marks'])})" for item in items),
        *(say(key) for key in ("project", "run.branch", "repo", "stack", "commit")),
    ]
    rows: list[Sequence[Cell]] = [
        [
            *(learner["name"], group.result(learner), round(learner["percent"], 1), learner["band"], ", ".join(learner["needs"])),
            *(_figure(mark, mark["earned"]) for mark in (group.mark(learner, item) for item in items)),
            *(group.project(learner), group.branch(learner), learner["repo"], group.stacks(learner), learner.get("commit") or ""),
        ]
        for learner in group.learners
    ]
    return Tab(say("export.summary"), head, rows, (32, 16, 10, 14, 44, *(14 for _ in items), 38, 26, 36, 40, 14))


def _marks(group: Group) -> Tab:
    say = group.say
    rows: list[Sequence[Cell]] = [
        [
            *(learner["name"], item["title"], group.category(item), group.status(mark["status"])),
            *(_figure(mark, mark["earned"]), _figure(mark, mark["marks"]), _figure(mark, lost_of(mark))),
            "\n".join(_reasons(mark)),
        ]
        for learner in group.learners
        for item in group.items
        for mark in (group.mark(learner, item),)
    ]
    head = [say(key) for key in ("learner", "item", "category", "result", "earned", "outof", "lost", "why")]
    return Tab(say("marks"), head, rows, (32, 30, 18, 14, 12, 12, 12, 90))


def _tests(group: Group) -> list[Tab]:
    say = group.say
    rows: list[Sequence[Cell]] = [
        [learner["name"], group.part(test), group.status(test["status"]), *(test.get(key) for key in ("passed", "failed", "skipped", "coverage"))]
        for learner in group.learners
        for test in _tests_of(learner)
    ]
    head = [*(say(key) for key in ("learner", "part", "result", "test.passed", "test.failed", "test.skipped")), f"{say('coverage')} %"]
    return [Tab(say("report.tests"), head, rows, (32, 36, 14, 12, 12, 12, 14))] if rows else []
