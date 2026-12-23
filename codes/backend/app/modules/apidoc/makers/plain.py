"""A .http file: the questions as plain text, sent from an editor or read as they are."""

from __future__ import annotations

from collections.abc import Iterator

from app.contracts import File
from app.modules.apidoc.book import Book, Entry, Folder, filled


def http(book: Book) -> File:
    head = [f"# {book.name}", *(f"# {line}" for line in book.text.splitlines()), ""]
    head += [f"@{name} = {value}" for name, value in book.here.values.items()]
    head += ["", f"# {book.server.name}", *(f"# @{name} = {value}" for name, value in book.server.values.items()), ""]
    lines = [line for folder, entry in book.entries for line in _entry(book, folder, entry)]
    return File(f"{book.slug}.http", "text/plain; charset=utf-8", "\n".join([*head, *lines]).encode())


def _entry(book: Book, folder: Folder, entry: Entry) -> Iterator[str]:
    asked = "&".join(f"{one.name}={one.value}" for one in entry.query if one.on)
    offered = [one.name for one in entry.query if not one.on]
    yield f"### {folder.name}: {entry.name}"
    yield f"# {entry.text}"
    yield from (f"# {one.status} {one.name}" for one in entry.saved)
    if offered:
        yield f"# {book.also}: {', '.join(offered)}"
    yield f"{entry.method} {{{{base}}}}{filled(entry)}{f'?{asked}' if asked else ''}"
    yield from (f"{one.name}: {one.value}" for one in entry.headers if one.on)
    if entry.body:
        yield from ("Content-Type: application/json", "", entry.body)
    yield ""
