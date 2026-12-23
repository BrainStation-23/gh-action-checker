"""A document as a PDF on A4: real text in both scripts, and no line or row cut by the end of a page."""

from __future__ import annotations

from collections.abc import Callable, Sequence
from datetime import datetime
from itertools import groupby
from typing import Final

from app.modules.reports.documents.model import Block as Part
from app.modules.reports.documents.model import Document, Grid, Item, Split, Text
from app.modules.reports.draw.canvas import FULL, LEADING, POINT, SIDE, Block, Canvas, Margins, drawn, joined, paper_of, placed
from app.modules.reports.draw.paint import color, soft
from app.support.say import Say

LOOKS: Final = {"meta": (8.6, False, "ink-3", 0.0, 0.4), "h1": (16.0, True, "ink", 7.0, 1.6), "h3": (10.6, True, "ink", 4.6, 1.2), "p": (9.8, False, "ink", 0.6, 1.8)}
"""Size, weight and colour of each kind of text, and the room over and under it."""
LABEL: Final = 7.0
PAD: Final = 2.0
CELL: Final = 9.0
TAB: Final = 1.1
"""How far a space at the start of a line of code moves it."""


def write(document: Document, say: Say, made: datetime) -> bytes:
    total = 1
    margins = Margins(say("app"), say.moment(made.isoformat()), document.title, lambda page: say("dig.page", n=page, all=total))
    paper = paper_of(margins, document.title, say.lang)
    canvas = Canvas(paper)
    blocks, places = list[Block](), list[tuple[int, float]]()
    for index, part in enumerate(_parts(document)):
        made_of = [*(_title(canvas, document.title) if not index else []), *_kept([_drawn(canvas, block) for block in part])]
        places += placed(made_of, page=places[-1][0] + 1 if places else 1)
        blocks += made_of
    total = places[-1][0]
    drawn(paper, blocks, places)
    return bytes(paper.output())


def _parts(document: Document) -> list[list[Part]]:
    found = [list(held) for split, held in groupby(document.blocks, lambda block: isinstance(block, Split)) if not split]
    return found or [[]]


def _title(canvas: Canvas, title: str) -> list[Block]:
    return _text(canvas, title, (24.0, True, "ink", 1.0, 2.4))


def _kept(parts: Sequence[tuple[bool, list[Block]]]) -> list[Block]:
    """A heading stays on the page of what it stands over."""
    found, waiting = list[Block](), list[Block]()
    for heads, blocks in parts:
        if heads:
            waiting += blocks
            continue
        first, *rest = blocks or [Block(0, lambda _: None)]
        found += [joined([*waiting, first]) if waiting else first, *rest]
        waiting = []
    return [*found, *waiting]


def _drawn(canvas: Canvas, part: Part) -> tuple[bool, list[Block]]:
    """Whether it is a heading, and what it is drawn as."""
    match part:
        case Item():
            return False, _item(canvas, part)
        case Grid():
            return False, _table(canvas, part)
        case Text("code", text):
            return False, _code(canvas, text)
        case Text(look, text):
            return look in {"h1", "h3"}, _text(canvas, text, LOOKS[look])
        case Split():
            return False, []


def _line(canvas: Canvas, x: float, width: float, text: str, size: float, *, bold: bool = False, ink: str = "ink", over: float = 0, under: float = 0) -> Block:
    def draw(y: float) -> None:
        canvas.written(x, y + over, width, [text], size, bold=bold, ink=ink)

    return Block(over + size * POINT * LEADING + under, draw)


def _text(canvas: Canvas, text: str, look: tuple[float, bool, str, float, float]) -> list[Block]:
    size, bold, ink, over, under = look
    lines = canvas.lines(text, FULL, size, bold=bold) or [""]
    last = len(lines) - 1
    return [_line(canvas, SIDE, FULL, line, size, bold=bold, ink=ink, over=over if not index else 0, under=under if index == last else 0) for index, line in enumerate(lines)]


def _item(canvas: Canvas, item: Item) -> list[Block]:
    width = FULL - LABEL
    said, noted = canvas.lines(item.text, width, 9.8), canvas.lines(item.note, width, 8.6)
    high = (9.8 * len(said) + 8.6 * len(noted)) * POINT * LEADING

    def draw(y: float) -> None:
        canvas.text(SIDE, y, LABEL, item.label, 9.8, bold=True, ink="ink-3")
        under = canvas.written(SIDE + LABEL, y, width, said, 9.8)
        canvas.written(SIDE + LABEL, under, width, noted, 8.6, ink="ink-3")

    return [Block(high + 1.6, draw)]


def _code(canvas: Canvas, text: str) -> list[Block]:
    """Line by line on one ground, each as far in as it was written."""
    rows = [(TAB * (len(line) - len(line.lstrip())), one) for line in text.split("\n") for one in canvas.lines(line.strip(), FULL - 8 - TAB * (len(line) - len(line.lstrip())), 8.2) or [""]]
    high = 8.2 * POINT * LEADING + 0.5

    def row(inset: float, line: str) -> Callable[[float], None]:
        def draw(y: float) -> None:
            canvas.bar(SIDE, y, FULL, high + 0.1, color("sunk"), radius=0)
            canvas.written(SIDE + 4 + inset, y + 0.2, FULL - 8 - inset, [line], 8.2, ink="ink-2")

        return draw

    edge = Block(2, lambda y: canvas.bar(SIDE, y, FULL, 2.1, color("sunk"), radius=0))
    return [Block(1.4, lambda _: None), edge, *(Block(high, row(*one)) for one in rows), edge, Block(2.4, lambda _: None)]


def _table(canvas: Canvas, grid: Grid) -> list[Block]:
    shares = grid.widths or [1.0] * len(grid.head)
    widths = [FULL * share / sum(shares) for share in shares]
    head = _head(canvas, grid, widths)
    rows = [_row(canvas, grid, widths, line, head) for line in range(len(grid.rows))]
    return [joined([Block(1.2, lambda _: None), head, *rows[:1]]), *rows[1:], Block(2.4, lambda _: None)]


def _head(canvas: Canvas, grid: Grid, widths: Sequence[float]) -> Block:
    names = [canvas.lines(name, width - 2 * PAD, 8.4, bold=True) for name, width in zip(grid.head, widths, strict=True)]
    high = max(map(len, names)) * 8.4 * POINT * LEADING + 3.4

    def draw(y: float) -> None:
        canvas.bar(SIDE, y, FULL, high, color("sunk"), radius=2.2)
        x = SIDE
        for lines, width in zip(names, widths, strict=True):
            canvas.written(x + PAD, y + 1.7, width - 2 * PAD, lines, 8.4, bold=True, ink="ink-2")
            x += width

    return Block(high, draw)


def _row(canvas: Canvas, grid: Grid, widths: Sequence[float], line: int, head: Block) -> Block:
    cells = [canvas.lines(text, width - 2 * PAD, CELL, bold=not index) for index, (text, width) in enumerate(zip(grid.rows[line], widths, strict=True))]
    high = max(1, *map(len, cells)) * CELL * POINT * LEADING + 3.2 + (1.5 if grid.barred >= 0 else 0)

    def draw(y: float) -> None:
        x = SIDE
        for index, (lines, width) in enumerate(zip(cells, widths, strict=True)):
            if index == grid.tinted:
                _pill(canvas, x + PAD, y + 1.0, width - 2 * PAD, " ".join(lines), grid.hues[line])
            else:
                under = canvas.written(x + PAD, y + 1.6, width - 2 * PAD, lines, CELL, bold=not index)
                if index == grid.barred:
                    _meter(canvas, x + PAD, under + 0.3, width - 2 * PAD, grid.shares[line])
            x += width
        canvas.line(SIDE, y + high, SIDE + FULL, y + high, color("line"))

    return Block(high, draw, head)


def _pill(canvas: Canvas, x: float, y: float, width: float, text: str, hue: str) -> None:
    wide = min(width, canvas.wide(text, 8.4, bold=True) + 4.4)
    canvas.bar(x, y, wide, 5.2, soft(color(hue), 0.2))
    canvas.text(x, y + 0.6, wide, text, 8.4, bold=True, ink=f"{hue}-ink", align="C")


def _meter(canvas: Canvas, x: float, y: float, width: float, share: float) -> None:
    canvas.bar(x, y, width, 1.2, color("sunk"))
    canvas.bar(x, y, width * min(1.0, share), 1.2, color("chart-4"))
