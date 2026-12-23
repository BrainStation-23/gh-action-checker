"""Insomnia: one export of format 4 with the questions and an environment for each place. It keeps no answers, so they stand in the notes."""

from __future__ import annotations

import json
import re
from hashlib import sha1
from typing import Final

from app.contracts import File, Json
from app.modules.apidoc.book import Book, Entry, Field, Place, filled, notes

VALUE: Final = re.compile(r"\{\{(\w+)\}\}")


def _id(kind: str, *names: str) -> str:
    return f"{kind}_{sha1('/'.join(names).encode(), usedforsecurity=False).hexdigest()}"


def _said(text: str) -> str:
    """Insomnia writes a value of the environment {{ _.name }}."""
    return VALUE.sub(r"{{ _.\1 }}", text)


def _listed(fields: tuple[Field, ...]) -> list[Json]:
    return [{"name": one.name, "value": _said(one.value), "description": one.text, "disabled": not one.on} for one in fields]


def insomnia(book: Book) -> File:
    space = _id("wrk", book.slug)
    base = _id("env", book.slug)
    found: list[Json] = [
        {"_id": space, "_type": "workspace", "parentId": None, "name": book.name, "description": book.text, "scope": "collection"},
        {"_id": base, "_type": "environment", "parentId": space, "name": book.name, "data": dict(book.here.values)},
        *(_place(book, place, base) for place in book.places),
    ]
    for index, folder in enumerate(book.folders):
        group = _id("fld", book.slug, str(index))
        found.append({"_id": group, "_type": "request_group", "parentId": space, "name": folder.name, "description": folder.text, "metaSortKey": index})
        found += [_request(book, entry, group, order) for order, entry in enumerate(folder.entries)]
    data = {"_type": "export", "__export_format": 4, "__export_source": book.slug, "resources": found}
    return File(f"{book.slug}.insomnia.json", "application/json", (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode())


def _place(book: Book, place: Place, base: str) -> Json:
    return {"_id": _id("env", book.slug, place.name), "_type": "environment", "parentId": base, "name": place.name, "data": dict(place.values)}


def _request(book: Book, entry: Entry, group: str, order: int) -> Json:
    return {
        "_id": _id("req", book.slug, entry.key),
        "_type": "request",
        "parentId": group,
        "name": entry.name,
        "description": notes(entry),
        "method": entry.method,
        "url": f"{{{{ _.base }}}}{_said(filled(entry))}",
        "parameters": _listed(entry.query),
        "headers": _listed(entry.headers),
        "body": {"mimeType": "application/json", "text": entry.body} if entry.body else {},
        "metaSortKey": order,
    }
