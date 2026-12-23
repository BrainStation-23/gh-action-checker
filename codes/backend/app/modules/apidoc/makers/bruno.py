"""Bruno: a zip with one folder per group, a .bru file per question and one per place. Unpack it, then open the folder."""

from __future__ import annotations

import io
import json
import re
import zipfile
from collections.abc import Iterable, Iterator
from typing import Final

from app.contracts import File
from app.modules.apidoc.book import HOLE, Book, Entry, Field, Place, notes

WHEN: Final = (1980, 1, 1, 0, 0, 0)
"""The time of every file in the zip, so the same API makes the same bytes."""
UNSAFE: Final = re.compile(r'[<>:"/\\|?*\x00-\x1f]+')


def _name(text: str) -> str:
    """A name any disk takes."""
    return UNSAFE.sub("-", text).strip(" .") or "-"


def _block(name: str, lines: Iterable[str]) -> str:
    inside = "\n".join(f"  {line}".rstrip() for line in lines)
    return f"{name} {{\n{inside}\n}}\n"


def _fields(fields: Iterable[Field]) -> list[str]:
    return [f"{'' if one.on else '~'}{one.name}: {one.value}" for one in fields]


def _entry(entry: Entry, order: int) -> str:
    whole = [part for part in entry.parts if f"{{{part.name}}}" in entry.path.split("/")]
    known = {part.name: part.value for part in entry.parts} | {part.name: f":{part.name}" for part in whole}
    asked = "&".join(f"{one.name}={one.value}" for one in entry.query if one.on)
    path = HOLE.sub(lambda found: known[found[1]], entry.path)
    blocks = [
        _block("meta", [f"name: {entry.name}", "type: http", f"seq: {order}"]),
        _block(entry.method.lower(), [f"url: {{{{base}}}}{path}{f'?{asked}' if asked else ''}", f"body: {'json' if entry.body else 'none'}", "auth: none"]),
    ]
    listed = (("params:query", _fields(entry.query)), ("params:path", _fields(whole)), ("headers", _fields(entry.headers)))
    blocks += [_block(name, lines) for name, lines in listed if lines]
    if entry.body:
        blocks.append(_block("body:json", entry.body.splitlines()))
    blocks.append(_block("docs", notes(entry).splitlines()))
    return "\n".join(blocks)


def _place(place: Place) -> str:
    return _block("vars", [f"{name}: {value}" for name, value in place.values.items()])


def _files(book: Book) -> Iterator[tuple[str, str]]:
    about = {"version": "1", "name": book.name, "type": "collection", "ignore": ["node_modules", ".git"]}
    yield "bruno.json", json.dumps(about, ensure_ascii=False, indent=2) + "\n"
    yield "collection.bru", _block("docs", book.text.splitlines())
    for place in book.places:
        yield f"environments/{_name(place.name)}.bru", _place(place)
    for index, folder in enumerate(book.folders, 1):
        inside = _name(folder.name)
        yield f"{inside}/folder.bru", _block("meta", [f"name: {folder.name}", f"seq: {index}"])
        for order, entry in enumerate(folder.entries, 1):
            yield f"{inside}/{_name(entry.name)}.bru", _entry(entry, order)


def bruno(book: Book) -> File:
    held = io.BytesIO()
    with zipfile.ZipFile(held, "w", zipfile.ZIP_DEFLATED) as box:
        for path, text in _files(book):
            box.writestr(zipfile.ZipInfo(f"{book.slug}/{path}", WHEN), text.encode(), zipfile.ZIP_DEFLATED)
    return File(f"{book.slug}.bruno.zip", "application/zip", held.getvalue())
