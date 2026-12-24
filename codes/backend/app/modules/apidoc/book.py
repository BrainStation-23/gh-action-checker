"""The API as a book of questions, made from the OpenAPI document: what every tool's own file is written from.

A value that changes from place to place is written {{name}}, as most of the tools write it.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterator, Mapping, Sequence
from dataclasses import dataclass
from typing import Any, Final
from urllib.parse import parse_qsl

from app.contracts import Json
from app.enums import HttpMethod
from app.modules.apidoc.spec import MEDIA, Said, title_of
from app.support.examples import NO_BODY

HOLE: Final = re.compile(r"\{(\w+)\}")
VARIED: Final[Mapping[str, str]] = {"lang": "{{lang}}", "learner": "{{learner}}"}
"""Parameters that take their value from the environment."""
COLUMNS: Final[Mapping[str, tuple[str, str]]] = {
    "is.{column}": ("is.module", "{{module}}"),
    "not.{column}": ("not.band", "Fair"),
    "min.{column}": ("min.percent", "50"),
    "max.{column}": ("max.percent", "90"),
}
"""A filter names a column. These are ones most reports have."""


@dataclass(frozen=True, slots=True)
class Field:
    """One value of a question. One that is off is only offered."""

    name: str
    value: str
    text: str
    on: bool = True


@dataclass(frozen=True, slots=True)
class Saved:
    """An answer that was kept, with the question that got it."""

    name: str
    text: str
    status: int
    method: str
    path: str
    sent: Mapping[str, str]
    given: str
    headers: Mapping[str, str]
    media: str
    body: str


@dataclass(frozen=True, slots=True)
class Entry:
    key: str
    name: str
    text: str
    method: str
    path: str
    """With {name} where a part of it is chosen."""
    parts: tuple[Field, ...]
    query: tuple[Field, ...]
    headers: tuple[Field, ...]
    body: str
    saved: tuple[Saved, ...]


@dataclass(frozen=True, slots=True)
class Folder:
    name: str
    text: str
    entries: tuple[Entry, ...]


@dataclass(frozen=True, slots=True)
class Place:
    """Where the site is asked: an environment of a tool."""

    name: str
    values: Mapping[str, str]


@dataclass(frozen=True, slots=True)
class Book:
    slug: str
    name: str
    text: str
    also: str
    """Stands before the parameters a question can take besides."""
    folders: tuple[Folder, ...]
    here: Place
    server: Place

    @property
    def places(self) -> tuple[Place, Place]:
        return self.here, self.server

    @property
    def entries(self) -> Iterator[tuple[Folder, Entry]]:
        return ((folder, entry) for folder in self.folders for entry in folder.entries)


def text_of(value: Any) -> str:
    if value is NO_BODY:
        return ""
    return value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, indent=2)


def folders_of(doc: Json, said: Said) -> tuple[Folder, ...]:
    entries: dict[str, list[Entry]] = {tag["name"]: [] for tag in doc["tags"]}
    for path, methods in doc["paths"].items():
        for method, about in methods.items():
            if method.upper() in HttpMethod:
                entries[about["tags"][0]].append(_entry(method, path, about, doc["components"]["responses"], said))
    return tuple(Folder(said[f"api.{tag['name']}"], tag["description"], tuple(entries[tag["name"]])) for tag in doc["tags"] if entries[tag["name"]])


def _entry(method: str, path: str, about: Json, shared: Json, said: Said) -> Entry:
    saved = tuple(_saved(about, shared, said))
    usual = next((one for one in saved if one.status < 300), None)
    asked, _, query = (usual.path if usual else path).partition("?")
    params = about.get("parameters", [])
    return Entry(
        key=about["operationId"],
        name=about["summary"],
        text=about["description"],
        method=method.upper(),
        path=path,
        parts=tuple(_parts(path, asked, params)),
        query=tuple(_query(params, dict(parse_qsl(query)))),
        headers=tuple(Field(one["name"], *_header(one)) for one in params if one["in"] == "header"),
        body=usual.given if usual else "",
        saved=saved,
    )


def _header(one: Json) -> tuple[str, str, bool]:
    return next(iter(one["schema"].get("enum", [""]))), one["description"], one["required"]


def _parts(path: str, asked: str, params: Sequence[Json]) -> Iterator[Field]:
    """What stands for {name} in the address of the usual example."""
    shape = re.escape(path).replace(r"\{", "{").replace(r"\}", "}")
    found = re.fullmatch(HOLE.sub(r"(?P<\1>.+)", shape), asked)
    texts = {one["name"]: one["description"] for one in params}
    for name in HOLE.findall(path):
        yield Field(name, VARIED.get(name) or (found[name] if found else name), texts.get(name, ""))


def _query(params: Sequence[Json], asked: Mapping[str, str]) -> Iterator[Field]:
    for one in params:
        if one["in"] != "query":
            continue
        name, value = COLUMNS.get(one["name"], (one["name"], VARIED.get(one["name"], "")))
        yield Field(name, value or asked.get(name, ""), one["description"], one["required"] or name in VARIED)


def _saved(about: Json, shared: Json, said: Said) -> Iterator[Saved]:
    for status, response in about["responses"].items():
        told = shared[response["$ref"].rpartition("/")[2]] if "$ref" in response else response
        for case in told.get("x-cases", []):
            media = case["headers"].get(MEDIA, "").partition(";")[0]
            kept = told.get("content", {}).get(media, {}).get("examples", {})
            body = next((one["value"] for one in kept.values() if one["summary"] == title_of(case, said)), NO_BODY)
            asked = case["asked"]
            yield Saved(
                name=title_of(case, said),
                text=f"{said[f'api.case.{case["case"]}.when']} {said[f'api.case.{case["case"]}.do']}",
                status=int(status),
                method=asked["method"],
                path=asked["path"],
                sent=asked["headers"],
                given=text_of(asked["body"]),
                headers=case["headers"],
                media=media,
                body=text_of(body),
            )


def filled(entry: Entry) -> str:
    """The address with every part of it in place."""
    values = {part.name: part.value for part in entry.parts}
    return HOLE.sub(lambda found: values.get(found[1], found[0]), entry.path)


def notes(entry: Entry) -> str:
    """What the entry is for and how it answers, as markdown: for a tool that keeps no answers."""
    lines = [entry.text, ""]
    lines += [f"- **{one.status}** {one.name}. {one.text}" for one in entry.saved]
    usual = entry.saved[0] if entry.saved else None
    if usual and usual.body:
        lines += ["", f"```{'json' if usual.media == 'application/json' else ''}", usual.body.rstrip(), "```"]
    return "\n".join(lines)
