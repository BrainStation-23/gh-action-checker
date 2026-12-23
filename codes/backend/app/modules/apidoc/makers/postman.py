"""Postman: a collection of format 2.1 with the kept answers, and an environment for each place."""

from __future__ import annotations

import json
import uuid
from collections.abc import Sequence
from http import HTTPStatus
from typing import Final
from urllib.parse import parse_qsl

from app.contracts import File, Json
from app.modules.apidoc.book import HOLE, Book, Entry, Field, Place, Saved

SCHEMA: Final = "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
SAME_ID: Final = uuid.UUID("5d0a4a1e-6d3b-4c39-9f5a-2f8a3f3f9b11")
"""The id of an item comes from its name, so a second import updates the first one."""
SHOWN_AS: Final = {"application/json": "json", "text/html": "html", "image/svg+xml": "xml"}


def _id(*names: str) -> str:
    return str(uuid.uuid5(SAME_ID, "/".join(names)))


def _file(name: str, data: Json) -> File:
    return File(name, "application/json", (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode())


def postman(book: Book) -> File:
    data = {
        "info": {"_postman_id": _id(book.slug), "name": book.name, "description": book.text, "schema": SCHEMA},
        "item": [{"name": folder.name, "description": folder.text, "item": [_item(entry) for entry in folder.entries]} for folder in book.folders],
        "variable": [{"key": name, "value": value, "type": "string"} for name, value in book.here.values.items()],
    }
    return _file(f"{book.slug}.postman_collection.json", data)


def environment(book: Book, place: Place, kind: str) -> File:
    values = [{"key": name, "value": value, "type": "default", "enabled": True} for name, value in place.values.items()]
    data = {"id": _id(book.slug, kind), "name": f"{book.name}: {place.name}", "values": values, "_postman_variable_scope": "environment"}
    return _file(f"{book.slug}.{kind}.postman_environment.json", data)


def _item(entry: Entry) -> Json:
    return {"name": entry.name, "request": _request(entry), "response": [_answer(entry, one) for one in entry.saved]}


def _listed(fields: Sequence[Field]) -> list[Json]:
    return [{"key": one.name, "value": one.value, "description": one.text, **({} if one.on else {"disabled": True})} for one in fields]


def _request(entry: Entry) -> Json:
    """A part that is a whole step of the path is a path variable; one inside a step is written out."""
    whole = {part.name for part in entry.parts if f"{{{part.name}}}" in entry.path.split("/")}
    parts = {part.name: part for part in entry.parts}
    steps = [HOLE.sub(lambda found: f":{found[1]}" if found[1] in whole else parts[found[1]].value, step) for step in entry.path.strip("/").split("/")]
    asked = "&".join(f"{one.name}={one.value}" for one in entry.query if one.on)
    found: Json = {
        "method": entry.method,
        "header": _listed(entry.headers),
        "url": {"raw": f"{{{{base}}}}/{'/'.join(steps)}{f'?{asked}' if asked else ''}", "host": ["{{base}}"], "path": steps, "query": _listed(entry.query), "variable": _listed([part for part in entry.parts if part.name in whole])},
        "description": entry.text,
    }
    return {**found, "body": _body(entry.body)} if entry.body else found


def _body(text: str) -> Json:
    return {"mode": "raw", "raw": text, "options": {"raw": {"language": "json"}}}


def _answer(entry: Entry, one: Saved) -> Json:
    path, _, query = one.path.partition("?")
    asked: Json = {
        "method": one.method,
        "header": [{"key": name, "value": value} for name, value in one.sent.items()],
        "url": {"raw": f"{{{{base}}}}{one.path}", "host": ["{{base}}"], "path": path.strip("/").split("/"), "query": [{"key": key, "value": value} for key, value in parse_qsl(query)]},
    }
    return {
        "id": _id(entry.key, one.name, str(one.status)),
        "name": f"{one.status} {one.name}",
        "originalRequest": {**asked, "body": _body(one.given)} if one.given else asked,
        "status": HTTPStatus(one.status).phrase,
        "code": one.status,
        "_postman_previewlanguage": SHOWN_AS.get(one.media, "text"),
        "header": [{"key": name, "value": value} for name, value in one.headers.items()],
        "cookie": [],
        "body": one.body,
    }

