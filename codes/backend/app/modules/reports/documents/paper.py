"""The question paper and its instructions as documents: the same words as on the page."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Final

from app.contracts import Json
from app.modules.reports.documents.model import Block, Cell, Document, Item, Split, Tab, Text
from app.modules.reports.documents.model import Grid as Table
from app.support.say import Say

LISTS: Final = ("needs", "ui")
"""The parts of a project that are done one by one."""


@dataclass(frozen=True, slots=True)
class Paper:
    say: Say
    guide: Json
    module: Json
    chosen: Sequence[str]
    """The projects that go in; all of them without one."""
    until: str
    """The deadline as a moment."""
    address: str
    """Where this site answers, for the links to its documents."""

    @property
    def stories(self) -> list[tuple[int, Json]]:
        return [(place, story) for place, story in enumerate(self.module["stories"], 1) if not self.chosen or story["project"] in self.chosen]

    @property
    def deadline(self) -> str:
        return f"{self.say('paper.deadline')}: {self.say.moment(self.until)}" if self.until else ""

    def link(self, story: Json) -> str:
        return f"{self.address}/docs/{story['brief']}" if story.get("brief") else ""


def _line(raw: str | Json) -> Json:
    return {"text": raw} if isinstance(raw, str) else raw


def _lines(story: Json, key: str) -> list[Json]:
    return [_line(raw) for raw in story.get(key) or ()]


def projects(paper: Paper) -> Document:
    say, stories = paper.say, paper.stories
    title = f"{paper.module['title']} · {paper.guide['paper']['title']}"
    some = "".join(f"-{story['project']}" for _, story in stories) if len(stories) < len(paper.module["stories"]) else ""
    blocks: list[Block] = [Text("meta", paper.deadline)] if paper.deadline else []
    for index, (number, story) in enumerate(stories):
        blocks += [*([Split()] if index else []), *_story(paper, number, story)]
    front = Tab(say("nav.paper"), [title], [[paper.deadline]] if paper.deadline else [], (80,))
    return Document(f"{paper.module['key']}-question-paper{some}", title, blocks, [front, *_tabs(paper)])


def _story(paper: Paper, number: int, story: Json) -> list[Block]:
    say = paper.say

    def listed(key: str, *, numbered: bool = False) -> list[Block]:
        return [
            Item(say.digits(f"{place}.") if numbered else "-", line["text"], say("example", text=line["example"]) if line.get("example") else "")
            for place, line in enumerate(_lines(story, key), 1)
        ]

    def told(key: str) -> list[Block]:
        return [Text("p", story[key])] if story.get(key) else []

    decide = listed("decide")
    parts: list[tuple[str, list[Block]]] = [
        ("paper.story", [Text("p", one) for one in story.get("story") or () if one]),
        ("paper.task", told("task")),
        ("paper.start", told("start")),
        ("paper.needs", listed("needs", numbered=True)),
        ("paper.ui", listed("ui")),
        ("paper.decide", [*decide, Text("p", say("paper.decide.note"))] if decide else []),
        ("paper.out", told("out")),
    ]
    about = (say("paper.for", who=story["who"]) if story.get("who") else "", story.get("time"), story["project"])
    return [
        Text("h1", f"{say('paper.project', n=number)}: {story['title']}"),
        Text("meta", " · ".join(str(part) for part in about if part)),
        *(block for key, held in parts if held for block in (Text("h3", say(key)), *held)),
        *([Text("meta", f"{say('spec.read')}: {paper.link(story)}")] if story.get("brief") else []),
    ]


def _tabs(paper: Paper) -> list[Tab]:
    say, stories = paper.say, [story for _, story in paper.stories]
    about: list[Sequence[Cell]] = [
        [
            *(story["project"], story["title"], story.get("who") or "", "\n\n".join(story.get("story") or ())),
            *(story.get("task") or "", story.get("start") or "", story.get("out") or "", paper.link(story)),
        ]
        for story in stories
    ]
    needs: list[Sequence[Cell]] = [
        [story["project"], place, say(f"paper.{key}"), line["text"], line.get("example") or "", "", ""]
        for story in stories
        for key in LISTS
        for place, line in enumerate(_lines(story, key), 1)
    ]
    decide: list[Sequence[Cell]] = [[story["project"], line["text"], line.get("example") or "", ""] for story in stories for line in _lines(story, "decide")]

    def heads(*keys: str) -> list[str]:
        return [say(key) for key in keys]

    return [
        Tab(
            say("paper.projects"),
            heads("project", "paper.name", "paper.who", "paper.story", "paper.task", "paper.start", "paper.out", "spec"),
            about,
            (14, 24, 30, 80, 60, 60, 40, 50),
        ),
        Tab(
            say("paper.needs"),
            [say("project"), "#", *heads("category", "paper.needs", "example.head", "done", "notes")],
            needs,
            (14, 6, 22, 60, 44, 10, 30),
        ),
        Tab(say("paper.decide"), heads("project", "paper.decide", "example.head", "paper.decide.note"), decide, (14, 50, 50, 50)),
    ]


def groups_of(paper: Paper) -> list[tuple[str, list[Json]]]:
    """The shared groups, with the module's common list as its own group where config/guide.yml puts it."""
    listed = paper.guide["paper"]["instructions"]
    placed: list[Json] = listed if any("module" in entry for entry in listed) else [*listed, {"module": True}]
    own = (paper.say("paper.every", module=paper.module["title"]), [_line(raw) for raw in paper.module["common"]])
    found = [own if "module" in entry else (str(entry["group"]), [_line(raw) for raw in entry["items"]]) for entry in placed]
    return [(title, lines) for title, lines in found if lines]


def instructions(paper: Paper) -> Document:
    say = paper.say
    title = f"{paper.module['title']} · {say('paper.instructions')}"
    blocks: list[Block] = [Text("meta", paper.deadline)] if paper.deadline else []
    rows: list[Sequence[Cell]] = []
    for name, lines in groups_of(paper):
        blocks.append(Text("h1", name))
        for place, line in enumerate(lines, 1):
            table = line.get("table")
            blocks.append(Item(say.digits(f"{place}."), line["text"], say("example", text=line["example"]) if line.get("example") else ""))
            blocks += [Text("code", line["code"])] if line.get("code") else []
            blocks += [Table(table["head"], table["rows"])] if table else []
            rows.append([name, place, line["text"], line.get("code") or line.get("example") or ""])
            rows += [["", None, row[0], " · ".join(row[1:])] for row in (table["rows"] if table else ())]
    head = [say("group"), "#", say("paper.instruction"), say("example.head")]
    return Document(f"{paper.module['key']}-instructions", title, blocks, [Tab(say("paper.instructions"), head, rows, (24, 6, 90, 60))])
