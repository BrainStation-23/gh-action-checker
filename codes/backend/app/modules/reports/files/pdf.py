"""A report as a PDF on its side: its figures, its graphs, and a table whose columns are as wide as what stands in them."""

from __future__ import annotations

from collections.abc import Iterator, Sequence
from contextlib import nullcontext
from dataclasses import dataclass
from functools import cached_property
from typing import Final

from app.enums import ColumnKind
from app.modules.reports.columns import NUMBERS, TIMES, Column, Row
from app.modules.reports.draw.canvas import LEADING, LYING, POINT, SIDE, Block, Canvas, Margins, drawn, paper_of, placed
from app.modules.reports.draw.paint import color, soft
from app.modules.reports.files.sheet import Sheet
from app.modules.reports.files.tints import GRAPHS, TILES, figures, is_tinted, tint
from app.modules.reports.files.widths import forced, needs, shared

SIZES: Final = (8.4, 7.8, 7.2, 6.6, 6.0)
"""A table with many columns is written smaller."""
PAD: Final = 1.6
CAP: Final = 45.0
MOST_LINES: Final = 24
CALM: Final = 7
"""Lines in the tallest cell before the table is written smaller."""
MOST_BARS: Final = 10
EVEN: Final = NUMBERS | TIMES
GAP: Final = 9.0
STEP: Final = 5.2
type Place = tuple[float, float, float]
"""From the left, from the top, and how wide."""


def write(sheets: Sequence[Sheet]) -> bytes:
    first = sheets[0]
    title = first.title if len(sheets) == 1 else first.say("rep.title")
    total = 1
    margins = Margins(first.say("app"), first.when, title, lambda page: first.digits(first.say("dig.page", n=page, all=total)))
    paper = paper_of(margins, title, first.lang, LYING)
    canvas, blocks, places = Canvas(paper), list[Block](), list[tuple[int, float]]()
    for sheet in sheets:
        section = list(_section(canvas, sheet))
        places += placed(section, LYING.end, places[-1][0] + 1 if places else 1)
        blocks += section
    total = places[-1][0]
    drawn(paper, blocks, places)
    return bytes(paper.output())


def _section(canvas: Canvas, sheet: Sheet) -> Iterator[Block]:
    yield _title(canvas, sheet)
    if tiles := figures(sheet):
        yield _row_of_tiles(canvas, sheet, tiles)
    if graphs := _graphs(sheet):
        yield _row_of_graphs(canvas, sheet, graphs)
    yield from Table(canvas, sheet).blocks()


def _title(canvas: Canvas, sheet: Sheet) -> Block:
    pills, height = _pills(canvas, sheet)

    def draw(y: float) -> None:
        canvas.text(SIDE, y - 1, LYING.full, sheet.title, 26, bold=True)
        canvas.text(SIDE, y + 11.6, LYING.full, sheet.about, 9, ink="ink-3")
        for x, line, width, name, value in pills:
            canvas.bar(x, y + 18 + line, width, 6, soft(color("tile-sky"), 0.16))
            canvas.text(x + 3, y + 18.9 + line, width, name, 8, ink="ink-2")
            start = canvas.wide(name, 8) + 1.6
            canvas.text(x + 3 + start, y + 18.9 + line, width - start - 5.6, value, 8, bold=True)

    return Block(20 + height, draw)


def _pills(canvas: Canvas, sheet: Sheet) -> tuple[list[tuple[float, float, float, str, str]], float]:
    """What the rows were narrowed by: a pill for each, over as many lines as they need, and how high that is."""
    found, x, line = [], SIDE, 0.0
    for name, value in sheet.filters():
        width = min(LYING.full, canvas.wide(name, 8) + canvas.wide(value, 8, bold=True) + 8.2)
        if x > SIDE and x + width > SIDE + LYING.full:
            x, line = SIDE, line + 7.4
        found.append((x, line, width, name, value))
        x += width + 2
    return found, line + 9 if found else 0.0


def _row_of_tiles(canvas: Canvas, sheet: Sheet, tiles: Sequence[tuple[str, str]]) -> Block:
    gap = 4.0
    width = (LYING.full - gap * (len(tiles) - 1)) / len(tiles)

    def draw(y: float) -> None:
        for index, (name, value) in enumerate(tiles):
            x = SIDE + index * (width + gap)
            canvas.bar(x, y, width, 18.5, soft(color(TILES[index]), 0.16), radius=4)
            canvas.text(x + 4.4, y + 2.6, width - 8, name, 8, ink="ink-2")
            canvas.text(x + 4.4, y + 7.2, width - 8, value, 19)

    return Block(24.5, draw)


type Counts = Sequence[tuple[str, int]]


def _graphs(sheet: Sheet) -> list[tuple[str, Counts]]:
    """The choices worth a graph: those that say good or bad first, and none where every value counts the same."""
    counts = [(key, one) for key, one in sheet.counts.items() if key not in {"learner", "module"} and len({count for _, count in one}) > 1]
    return sorted(counts, key=lambda pair: not is_tinted(sheet, pair[0]))[: len(GRAPHS)]


def _row_of_graphs(canvas: Canvas, sheet: Sheet, graphs: Sequence[tuple[str, Counts]]) -> Block:
    width = (LYING.full - GAP * (len(GRAPHS) - 1)) / len(GRAPHS)

    def draw(y: float) -> None:
        for index, (key, counts) in enumerate(graphs):
            _graph(canvas, sheet, (SIDE + index * (width + GAP), y, width), (key, counts, GRAPHS[index]))

    return Block(6.4 + STEP * max(min(len(counts), MOST_BARS) for _, counts in graphs) + 5, draw)


def _graph(canvas: Canvas, sheet: Sheet, place: Place, graph: tuple[str, Counts, str]) -> None:
    x, y, width = place
    key, counts, hue = graph
    values = {label: value for value, label in sheet.table.labels.get(key, {}).items()}
    shown = sorted(counts, key=lambda pair: -pair[1])[:MOST_BARS] if len(counts) > MOST_BARS else counts
    most, name, end = max(count for _, count in shown), min(width * 0.52, max(canvas.wide(label, 7.8) for label, _ in shown) + 0.6), 11.0
    left = sheet.say("seek.more.n", n=sheet.digits(str(len(counts) - len(shown)))) if len(counts) > len(shown) else ""
    canvas.text(x, y, width, " · ".join(filter(None, (sheet.head(key), left))), 9, bold=True)
    for index, (label, count) in enumerate(shown):
        line = y + 6 + index * STEP
        room = width - name - 3 - end
        canvas.text(x, line, name, label, 7.8, ink="ink-2")
        canvas.bar(x + name + 3, line + 0.6, room, 2.7, color("sunk"))
        canvas.bar(x + name + 3, line + 0.6, max(2.7, room * count / most), 2.7, color(tint(sheet, key, values.get(label, label)) or hue))
        canvas.text(x + width - end, line, end, sheet.digits(f"{count:,}"), 7.8, bold=True, align="R")


@dataclass(frozen=True)
class Table:
    canvas: Canvas
    sheet: Sheet

    @cached_property
    def _fit(self) -> tuple[float, list[float]]:
        """The largest size at which no word is broken and no row grows tall, and the width of each column at it."""
        first: tuple[float, list[float]] | None = None
        for size in SIZES:
            asked = needs(self.sheet, lambda text, bold, points=size: self.canvas.wide(text, points, bold=bold), 2 * PAD, CAP * size / SIZES[0])  # type: ignore[misc]
            if widths := shared(asked, LYING.full):
                first = first or (size, widths)
                if max(need.most / width for need, width in zip(asked, widths, strict=True)) <= CALM:
                    return size, widths
        if first:
            return first
        return SIZES[-1], forced(asked, LYING.full)

    def blocks(self) -> Iterator[Block]:
        size, widths = self._fit
        columns = self.sheet.table.columns
        places = [SIDE + sum(widths[:index]) for index in range(len(widths))]
        head = self._head(size, places, widths)
        yield head
        for row in self.sheet.rows:
            yield self._line(size, places, (columns, self.sheet.cells(row), row), head)
        if self.sheet.totals:
            yield self._line(size, places, (columns, self.sheet.total_cells(), None), head)

    def _head(self, size: float, places: Sequence[float], widths: Sequence[float]) -> Block:
        canvas, tall = self.canvas, size * POINT * LEADING
        cells = [canvas.lines(text, width - 2 * PAD + 0.2, size, bold=True, most=4) for text, width in zip(self.sheet.heads, widths, strict=True)]
        height = max(len(cell) for cell in cells) * tall + 2 * PAD

        def draw(y: float) -> None:
            canvas.bar(SIDE, y, LYING.full, height, color("sunk"), radius=2)
            for column, x, width, cell in zip(self.sheet.table.columns, places, widths, cells, strict=True):
                canvas.written(x + PAD, y + PAD, width - 2 * PAD, cell, size, bold=True, ink="ink-2", align=_side(column))

        return Block(height, draw)

    def _line(self, size: float, places: Sequence[float], told: tuple[Sequence[Column], Sequence[str], Row | None], head: Block) -> Block:
        canvas, tall, (columns, texts, row) = self.canvas, size * POINT * LEADING, told
        widths = self._fit[1]
        bold = [row is None or column.key == "learner" for column in columns]
        cells = [canvas.lines(text, width - 2 * PAD + 0.2, size, bold=strong, most=MOST_LINES) for text, width, strong in zip(texts, widths, bold, strict=True)]
        height = max(1, *(len(cell) for cell in cells)) * tall + 2 * PAD + 0.8

        def draw(y: float) -> None:
            for column, x, width, cell, strong in zip(columns, places, widths, cells, bold, strict=True):
                hue = self._tint(column, row, cell, (x, y, width), size)
                with canvas.even() if column.kind in EVEN else nullcontext():
                    canvas.written(x + PAD, y + PAD, width - 2 * PAD, cell, size, bold=strong, ink=f"{hue}-ink" if hue else "ink", align=_side(column))
                if row and column.kind is ColumnKind.PERCENT:
                    _share(canvas, (x + PAD, y + PAD + tall + 0.3, width - 2 * PAD), row.get(column.key))
            canvas.line(SIDE, y + height, SIDE + LYING.full, y + height, color("line"))

        return Block(height, draw, head)

    def _tint(self, column: Column, row: Row | None, cell: Sequence[str], place: Place, size: float) -> str:
        """The colour of a value that says good or bad, laid under its text."""
        hue = tint(self.sheet, column.key, row.get(column.key)) if row else ""
        if hue and cell:
            x, y, width = place
            wide = min(width - 1, max(self.canvas.wide(line, size) for line in cell) + 3.2)
            self.canvas.bar(x + PAD - 1.4, y + PAD - 0.5, wide, len(cell) * size * POINT * LEADING + 1, soft(color(hue), 0.2), radius=2.4)
        return hue


def _side(column: Column) -> str:
    return "R" if column.kind in NUMBERS else "L"


def _share(canvas: Canvas, place: Place, value: object) -> None:
    """A percent as a thin bar under its number."""
    x, y, width = place
    if isinstance(value, int | float):
        canvas.bar(x, y, width, 0.9, color("sunk"))
        if value > 0:
            canvas.bar(x, y, max(0.9, width * min(100.0, value) / 100), 0.9, color("chart-4"))
