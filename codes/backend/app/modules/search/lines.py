"""The lines of the index, made from the same data the pages are drawn from."""

from __future__ import annotations

import re
import unicodedata
from collections import Counter
from collections.abc import Callable, Iterable, Iterator, Mapping
from dataclasses import asdict, dataclass, replace
from typing import Final

from app.contracts import Json
from app.enums import DigestName, DocumentFormat, DocumentName, ExportFormat, RuleKey, SearchGroup
from app.support.projects import project_name

HEADING: Final = re.compile(r"(#{1,3})\s+(\S.*?)(?:\s+#+)?\s*")
FENCE: Final = re.compile(r"\s*(```|~~~)")
MARKS: Final = re.compile(r"\*\*|__|[*_`]")
LINK: Final = re.compile(r"\[([^\]]+)\]\([^)]*\)")
SPACE: Final = re.compile(r"\s")
RULES: Final[Mapping[RuleKey, tuple[str, str]]] = {
    RuleKey.MUST: ("s-pass", "rule.must"),
    RuleKey.SHOULD: ("s-pass", "rule.should"),
    RuleKey.MUST_NOT: ("s-fail", "rule.must_not"),
    RuleKey.SHOULD_NOT: ("s-fail", "rule.should_not"),
    RuleKey.GOOD: ("medal", "rule.good"),
    RuleKey.YOURS: ("bulb", "guide.yours"),
}
"""The lists of rules in the guide: the icon of each and the word for it."""

TYPED: Final[Mapping[str, str]] = {"xlsx": "excel", "docx": "word"}
"""What people type for a kind of file, where it is not the end of its name."""

type Say = Callable[..., str]


@dataclass(frozen=True, slots=True)
class Line:
    """One thing to find. `more` holds words that find it and are never shown; `sought` is a text to show on the page it opens,
    `file` the address of what it saves."""

    key: str
    group: SearchGroup
    title: str
    note: str
    icon: str
    href: str = ""
    more: str = ""
    sought: str = ""
    file: str = ""
    percent: float | None = None
    face: Json | None = None


def lines_of(data: Json, say: Say) -> list[Json]:
    found = [line for read in READERS for line in read(data, say)]
    twice = Counter(line.key for line in found)
    ready = (replace(line, key=f"{line.key}#{index}") if twice[line.key] > 1 else line for index, line in enumerate(found))
    return [{key: value for key, value in asdict(line).items() if value not in ("", None)} for line in ready]


def _joined(*parts: str | None) -> str:
    return " · ".join(part for part in parts if part)


def _text(line: str | Json) -> tuple[str, str]:
    """A line of the guide and its example."""
    return (line, "") if isinstance(line, str) else (line["text"], line.get("example", ""))


def _built(data: Json, learner: Json) -> list[str]:
    """What was checked, then the rest of what the repo is built with."""
    return list(dict.fromkeys([*(part["stack"] for part in learner["stacks"]), *(one["key"] for one in data["built"].get(learner["id"], []))]))


def _which(data: Json, module: Json) -> str:
    """The module's name, where there is more than one to tell apart."""
    return str(module["title"]) if len(data["modules"]) > 1 else ""


def _people(data: Json, say: Say) -> Iterator[Line]:
    for module in data["modules"]:
        for learner in module["learners"]:
            named = re.fullmatch(r"(.*?)\s*\(([^)]*)\)", learner["name"])
            name, code = named.groups() if named else (learner["name"], "")
            project = project_name(say, module, learner["project"])
            yield Line(
                key=learner["id"],
                group=SearchGroup.LEARNERS,
                title=name or learner["name"],
                note=_joined(code, _which(data, module), project, say("passed" if learner["passed"] else "notyet")),
                icon="people",
                href=f"/learner/{learner['id']}",
                more=" ".join([learner["repo"], learner.get("branch", ""), learner["band"], module["title"], *(f"{key} {data['techs'][key]['name']}" for key in _built(data, learner))]),
                percent=learner["percent"],
                face={"name": learner["name"], "repo": learner["repo"]},
            )


def _modules(data: Json, say: Say) -> Iterator[Line]:
    saved = {module["key"]: len(module["learners"]) for module in data["modules"]}
    for module in data["guide"]["modules"]:
        key, title = module["key"], module["title"]
        more = f"{key} {module.get('week', '')} module"
        places = (("results", "results", "/results"), ("growth", "trend", "/growth"), ("guide", "sign", "/guide"), ("paper", "paper", "/paper"))
        for place, icon, path in places:
            of_people = place in ("results", "growth")
            if of_people and key not in saved:
                continue
            note = say("learners.n", saved[key]) if of_people else say("module")
            yield Line(f"{place}/{key}", SearchGroup.MODULES, _joined(title, say(f"nav.{icon}")), note, icon, f"{path}?module={key}", more)


def _projects(data: Json, say: Say) -> Iterator[Line]:
    for module in data["guide"]["modules"]:
        paper = f"/paper?module={module['key']}"
        for story in module["stories"]:
            note = _joined(module["title"], story.get("who"))
            more = " ".join([story["project"], story.get("problem", ""), *story.get("story", []), story.get("task", "")])
            yield Line(f"{module['key']}/{story['project']}", SearchGroup.PROJECTS, story["title"], note, "folder", paper, more, story["title"])
            for part in ("needs", "ui", "decide"):
                for line in story.get(part) or []:
                    text, example = _text(line)
                    about = _joined(story["title"], say(f"paper.{part}"))
                    yield Line(f"{story['project']}/{part}", SearchGroup.INSTRUCTIONS, text, about, "list", paper, example, text)


def _instructions(data: Json, say: Say) -> Iterator[Line]:
    paper = say("nav.paper")
    for entry in data["guide"]["paper"]["instructions"]:
        for line in entry.get("items", []):
            text, example = _text(line)
            yield Line("paper", SearchGroup.INSTRUCTIONS, text, _joined(paper, entry["group"]), "paper", "/paper", example, text)
    for module in data["guide"]["modules"]:
        for line in module.get("common", []):
            text, example = _text(line)
            href = f"/paper?module={module['key']}"
            yield Line("paper", SearchGroup.INSTRUCTIONS, text, _joined(paper, module["title"]), "paper", href, example, text)


def _rules(data: Json, say: Say) -> Iterator[Line]:
    guide = data["guide"]
    lists = [(guide["rules"], "/guide", ""), *((one.get("rules", {}), f"/guide?module={one['key']}", one["title"]) for one in guide["modules"])]
    for rules, href, module in lists:
        for key, (icon, word) in RULES.items():
            for line in rules.get(key) or []:
                text, example = _text(line)
                note = _joined(say("nav.sign"), say(word), module)
                yield Line("rule", SearchGroup.RULES, text, note, icon, href, example, text)


def _steps(data: Json, say: Say) -> Iterator[Line]:
    for step in data["guide"]["path"]:
        yield Line("path", SearchGroup.STEPS, step["title"], say("nav.sign"), step.get("icon", "route"), "/guide", step["text"], step["title"])
    for key, stop in data["stops"].items():
        more = " ".join([stop["what"], *stop["steps"]])
        yield Line(f"how/{key}", SearchGroup.STEPS, stop["title"], say("nav.route"), "route", f"/how?stop={key}", more)


def _items(data: Json, say: Say) -> Iterator[Line]:
    for module in data["modules"]:
        scoring = module["scoring"]
        for item in scoring["items"]:
            yield Line(
                key=f"{module['key']}/{item['key']}",
                group=SearchGroup.ITEMS,
                title=item["title"],
                note=_joined(_which(data, module), scoring["categories"].get(item.get("category"), {}).get("title", ""), say("marks.n", item["marks"])),
                icon=data["icons"]["items"].get(item["key"], "file"),
                href=f"/results?module={module['key']}&needs={item['key']}",
                more=f"{item['key']} {item.get('short', '')}",
            )


def _stacks(data: Json, say: Say) -> Iterator[Line]:
    for module in data["modules"]:
        users: dict[str, list[str]] = {}
        for learner in module["learners"]:
            for key in _built(data, learner):
                users.setdefault(key, []).append(learner["name"])
        for key, names in users.items():
            tech = data["techs"][key]
            yield Line(
                key=f"{module['key']}/{key}",
                group=SearchGroup.STACKS,
                title=tech["name"],
                note=_joined(_which(data, module), say(f"tech.{tech['kind']}"), say("learners.n", len(names))),
                icon=tech["icon"],
                href=f"/results?module={module['key']}&stack={key}",
                more=" ".join([key, tech["also"], *names]),
            )


def _once(terms: Iterable[Json]) -> Iterable[Json]:
    """A check and a technology can share a name. The first says what it is, the next adds its logo."""
    named: dict[str, Json] = {}
    for term in terms:
        named[term["term"]] = {**term, **named.get(term["term"], {})}
    return named.values()


def _terms(data: Json, say: Say) -> Iterator[Line]:
    for term in _once(data["terms"]):
        more = " ".join([term.get("key", ""), term["kind"], *term.get("aliases", [])]).strip()
        yield Line(f"term/{term['term']}", SearchGroup.TERMS, term["term"], term["what"], term.get("icon", "book"), more=more)
    of_modules = ((f"/paper?module={module['key']}", word) for module in data["guide"]["modules"] for word in module.get("words", []))
    for paper, word in (*(("/paper", word) for word in data["guide"]["paper"]["words"]), *of_modules):
        yield Line(f"word/{word['term']}", SearchGroup.TERMS, word["term"], word["means"], "book", paper, sought=word["term"])


def slug(text: str) -> str:
    """The id lib/markdown.tsx gives a heading."""
    kept = (char for char in text.lower() if char in " _-" or char.isspace() or unicodedata.category(char)[0] in "LNM")
    return SPACE.sub("-", "".join(kept).strip())


def _headings(text: str) -> Iterable[tuple[int, str]]:
    fenced = False
    for line in text.splitlines():
        if FENCE.match(line):
            fenced = not fenced
        found = None if fenced else HEADING.fullmatch(line)
        if found:
            yield len(found[1]), LINK.sub(r"\1", MARKS.sub("", found[2]))


def _documents(data: Json, say: Say) -> Iterator[Line]:
    for key, doc in data["guide"]["docs"].items():
        used: Counter[str] = Counter()
        name = key
        for level, title in _headings(doc["text"]):
            base = slug(title)
            anchor = f"{base}-{used[base]}" if used[base] else base
            used[base] += 1
            if level == 1:
                name = title
                yield Line(f"docs/{key}", SearchGroup.DOCUMENTS, title, say("foot.docs"), "file", f"/docs/{key}", key)
                continue
            yield Line(f"docs/{key}/{anchor}", SearchGroup.DOCUMENTS, title, name, "list", f"/docs/{key}#{anchor}")


def _files(data: Json, say: Say) -> Iterator[Line]:
    """Everything the server writes for a whole module, in each kind of file."""
    checked = [(module["key"], module["title"]) for module in data["modules"] if module["learners"]]
    asked = [(module["key"], module["title"]) for module in data["guide"]["modules"]]
    every = [("all", say("modules.all"))] if len(checked) > 1 else []
    papers = ((DocumentName.RESULTS, "nav.results", "results", [*checked, *every]), (DocumentName.QUESTIONS, "nav.paper", "paper", asked), (DocumentName.INSTRUCTIONS, "paper.instructions", "list", asked))
    for name, word, icon, modules in papers:
        for form in DocumentFormat:
            for key, title in modules:
                yield _file(say, (say(word), title, icon), form, f"/api/documents/{name}/file.{form}?module={key}")
    for kind in ExportFormat:
        for key, title in checked:
            yield _file(say, (say(f"dig.{DigestName.GROUP}"), title, "report"), kind, f"/api/digests/{DigestName.GROUP}/file.{kind}?of={key}")


def _file(say: Say, what: tuple[str, str, str], form: str, address: str) -> Line:
    name, module, icon = what
    more = f"{TYPED.get(form, form)} {form} {say('seek.more.files')}"
    return Line(f"file{address}", SearchGroup.FILES, f"{name}: {say(f'format.{form}')}", _joined(module, say("seek.do.save")), icon, more=more, file=address)


def _addresses(data: Json, say: Say) -> Iterator[Line]:
    for one in data["api"]["addresses"]:
        key, asked = one["key"], f"{one['method']} {one['path']}"
        yield Line(f"api/{key}", SearchGroup.ADDRESSES, say(f"api.op.{key}"), asked, "api", f"/endpoints?at={key}", f"{key} {say(f'api.op.{key}.text')}")


def _settings(data: Json, say: Say) -> Iterator[Line]:
    for name in data["api"]["settings"]:
        yield Line(f"env/{name}", SearchGroup.SETTINGS, name, say(f"env.{name}"), "sliders", "/endpoints", name.replace("_", " "), name)


READERS: Final[tuple[Callable[[Json, Say], Iterator[Line]], ...]] = (
    _people,
    _modules,
    _projects,
    _stacks,
    _items,
    _instructions,
    _rules,
    _steps,
    _documents,
    _files,
    _addresses,
    _settings,
    _terms,
)
