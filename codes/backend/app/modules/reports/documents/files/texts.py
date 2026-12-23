"""A document as Markdown and as plain text."""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from datetime import datetime
from textwrap import wrap
from typing import Final

from app.modules.reports.documents.model import Block, Document, Grid, Item, Split, Text
from app.support.say import Say

WIDTH: Final = 78
MARKS: Final = re.compile(r"([\\`*_\[\]<>|])")
GAPS: Final = re.compile(r"\n{3,}")
LEVEL: Final = {"h1": "##", "h3": "####"}


def _put_together(lines: Iterable[str]) -> str:
    return f"{GAPS.sub('\n\n', '\n'.join(lines)).strip()}\n"


def _safe(text: str) -> str:
    return MARKS.sub(r"\\\1", text).replace("\n", " ")


def markdown(document: Document, _say: Say, _made: datetime) -> bytes:
    lines = [f"# {_safe(document.title)}", ""]
    for block in document.blocks:
        lines += _marked(block)
    return _put_together(lines).encode()


def _marked(block: Block) -> list[str]:
    match block:
        case Split():
            return ["", "---", ""]
        case Item(label, text, note):
            return [f"{label} {_safe(text)}", *([f"{' ' * (len(label) + 1)}*{_safe(note)}*"] if note else [])]
        case Grid():
            rows = [f"| {' | '.join(map(_safe, row))} |" for row in (block.head, *block.rows)]
            return ["", rows[0], f"|{'---|' * len(block.head)}", *rows[1:], ""]
        case Text("code", text):
            return ["", "~~~~markdown", *text.split("\n"), "~~~~", ""]
        case Text("meta", text):
            return [f"{_safe(text)}  "]
        case Text("p", text):
            return ["", _safe(text), ""]
        case Text(look, text):
            return ["", f"{LEVEL[look]} {_safe(text)}", ""]


def plain(document: Document, _say: Say, _made: datetime) -> bytes:
    """With the mark that tells an older editor the letters are UTF-8."""
    lines = [document.title, "=" * min(WIDTH, len(document.title))]
    for block in document.blocks:
        lines += _told(block)
    return _put_together(lines).encode("utf-8-sig")


def _hung(text: str, first: str, rest: str) -> list[str]:
    return wrap(text, WIDTH, initial_indent=first, subsequent_indent=rest, break_long_words=False, break_on_hyphens=False)


def _told(block: Block) -> list[str]:
    match block:
        case Split():
            return ["", "=" * WIDTH]
        case Item(label, text, note):
            room = " " * (len(label) + 1)
            return [*_hung(text, f"{label} ", room), *_hung(note, room, room)]
        case Grid():
            return [*(line for row in block.rows for line in _hung(_row(block.head, row), "    - ", "      ")), ""]
        case Text("code", text):
            return ["", *(f"    {line}".rstrip() for line in text.split("\n")), ""]
        case Text("meta", text):
            return _hung(text, "", "")
        case Text("p", text):
            return ["", *_hung(text, "", ""), ""]
        case Text(look, text):
            return ["", text, "-" * min(WIDTH, len(text))] if look == "h1" else ["", f"{text}:"]


def _row(head: Sequence[str], row: Sequence[str]) -> str:
    return f"{row[0]}: {' · '.join(f'{name}: {value}' for name, value in zip(head[1:], row[1:], strict=True))}"
