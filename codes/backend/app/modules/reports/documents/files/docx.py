"""A document as a Word file: text to change, and tables whose rows stay whole."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import datetime
from typing import Final

from app.modules.reports.documents.model import Block, Document, Grid, Item, Look, Split, Text
from app.modules.reports.draw.canvas import FULL
from app.modules.reports.draw.office import Package, cell, pages, paragraph, row, run, table
from app.modules.reports.draw.paint import color, soft
from app.support.say import GLUE, Say

LABEL: Final = 8.0


def write(document: Document, say: Say, made: datetime) -> bytes:
    tab = "<w:r><w:tab/></w:r>"
    head = paragraph(run(say("app"), 8.5, bold=True), tab, run(say.moment(made.isoformat()), 8.5, ink="ink-3"), tab=FULL)
    foot = paragraph(run(document.title, 8.5, ink="ink-3"), tab, *pages(say.words["dig.page"]), tab=FULL)
    title = paragraph(run(document.title, 22, bold=True), style="Heading1", after=4)
    return Package().pack(title + "".join(_body(document)), head, foot, document.title, say.lang)


def _body(document: Document) -> Iterator[str]:
    split = False
    for block in document.blocks:
        if isinstance(block, Split):
            split = True
            continue
        yield _block(block, page=split)
        split = False


def _block(block: Block, *, page: bool) -> str:
    match block:
        case Text(look, text):
            return _text(look, text, page=page)
        case Item(label, text, note):
            told = [paragraph(run(text, 10)), *([paragraph(run(note, 9, ink="ink-3"))] if note else [])]
            return table((LABEL, FULL - LABEL), [row([cell(LABEL, paragraph(run(label, 10, bold=True, ink="ink-3")), top=True), cell(FULL - LABEL, *told, top=True)])])
        case Grid():
            return _table(block)
        case Split():
            return ""


def _text(look: Look, text: str, *, page: bool) -> str:
    match look:
        case "h1":
            return paragraph(run(text, 16, bold=True), style="Heading1", before=0 if page else 16, after=4, keep=True, page=page)
        case "h3":
            return paragraph(run(text, 11, bold=True), style="Heading2", before=12, after=4, keep=True)
        case "meta":
            return paragraph(run(text, 9, ink="ink-3"), after=1)
        case "code":
            lines = (paragraph(run(line.replace("  ", GLUE * 2), 8.5, ink="ink-2")) for line in text.split("\n"))
            return table((FULL,), [row([cell(FULL, line, fill=color("sunk"))]) for line in lines]) + paragraph(run(" ", 4))
        case "p":
            return "".join(paragraph(run(line, 10), before=2, after=5) for line in text.split("\n"))


def _table(grid: Grid) -> str:
    shares = grid.widths or [1.0] * len(grid.head)
    widths = [FULL * share / sum(shares) for share in shares]
    head = row([cell(width, paragraph(run(name, 9, bold=True, ink="ink-2")), fill=color("sunk"), top=True) for name, width in zip(grid.head, widths, strict=True)], head=True)
    rows = [row([_cell(grid, line, index, width) for index, width in enumerate(widths)]) for line in range(len(grid.rows))]
    return table(widths, [head, *rows], pad=(1.2, 1.6), ruled=True) + paragraph(run(" ", 4))


def _cell(grid: Grid, line: int, index: int, width: float) -> str:
    text = grid.rows[line][index]
    if index == grid.tinted:
        hue = grid.hues[line]
        return cell(width, paragraph(run(f"{GLUE}{text}{GLUE}", 9.5, bold=True, ink=f"{hue}-ink", fill=soft(color(hue), 0.2))), top=True)
    return cell(width, paragraph(run(text, 9.5, bold=not index)), top=True)
