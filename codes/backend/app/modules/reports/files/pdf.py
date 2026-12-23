"""A report as a PDF on its side: its figures, its graphs, and a table whose columns are as wide as what stands in them."""

from __future__ import annotations

from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from functools import cached_property
from typing import Final

from app.enums import ColumnKind
from app.modules.reports.columns import NUMBERS, Column, Row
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
GAP: Final = 9.0
STEP: Final = 5.2


def write(sheets: Sequence[Sheet]) -> bytes:
    first = sheets[0]
    title = first.title if len(sheets) == 1 else first.say("rep.title")
    total = 1
    margins = Margins(title, first.when, first.say("app"), lambda page: first.digits(first.say("dig.page", n=page, all=total)))
    paper = paper_of(margins, title, first.lang, LYING)
    canvas, blocks, places = Canvas(paper), list[Block](), list[tuple[int, float]]()
    for sheet in sheets:
        section = list(_section(canvas, sheet))
        places += placed(section, LYING.end, places[-1][0] + 1 if places else 1)
        blocks += section
    total = places[-1][0]
    drawn(paper, blocks, places)
    return bytes(paper.output())


def _section(on: Canvas, sheet: Sheet) -> Iterator[Block]:
    yield _title(on, sheet)
    if tiles := figures(sheet):
        yield _row_of_tiles(on, sheet, tiles)
    if graphs := _graphs(sheet):
        yield _row_of_graphs(on, sheet, graphs)
    yield from Table(on, sheet).blocks()


def _title(on: Canvas, sheet: Sheet) -> Block:
    lines = on.lines(" · ".join(f"{name}: {value}" for name, value in sheet.filters()), LYING.full, 8.6)

    def draw(y: float) -> None:
        on.text(SIDE, y, LYING.full, sheet.title, 19, bold=True)
        on.text(SIDE, y + 9.6, LYING.full, sheet.about, 8.6, ink="ink-3")
        on.written(SIDE, y + 14.2, LYING.full, lines, 8.6, ink="ink-2")

    return Block(17 + len(lines) * 8.6 * POINT * LEADING, draw)


def _row_of_tiles(on: Canvas, sheet: Sheet, tiles: Sequence[tuple[str, str]]) -> Block:
    gap = 4.0
    width = (LYING.full - gap * (len(tiles) - 1)) / len(tiles)

    def draw(y: float) -> None:
        for at, (name, value) in enumerate(tiles):
            x = SIDE + at * (width + gap)
            on.bar(x, y, width, 16, soft(color(TILES[at]), 0.16), radius=3.4)
            on.text(x + 4, y + 2.2, width - 8, name, 7.8, ink="ink-2")
            on.text(x + 4, y + 6.6, width - 8, value, 15)

    return Block(21, draw)


type Counts = Sequence[tuple[str, int]]


def _graphs(sheet: Sheet) -> list[tuple[str, Counts]]:
    """The choices worth a graph: those that say good or bad first, and none where every value counts the same."""
    counts = [(key, one) for key, one in sheet.counts.items() if key not in {"learner", "module"} and len({count for _, count in one}) > 1]
    return sorted(counts, key=lambda pair: not is_tinted(sheet, pair[0]))[: len(GRAPHS)]


def _row_of_graphs(on: Canvas, sheet: Sheet, graphs: Sequence[tuple[str, Counts]]) -> Block:
    width = (LYING.full - GAP * (len(GRAPHS) - 1)) / len(GRAPHS)

    def draw(y: float) -> None:
        for at, (key, counts) in enumerate(graphs):
            _graph(on, sheet, (SIDE + at * (width + GAP), y, width), (key, counts, GRAPHS[at]))

    return Block(6.4 + STEP * max(min(len(counts), MOST_BARS) for _, counts in graphs) + 5, draw)


def _graph(on: Canvas, sheet: Sheet, place: tuple[float, float, float], graph: tuple[str, Counts, str]) -> None:
    x, y, width = place
    key, counts, hue = graph
    values = {label: value for value, label in sheet.table.labels.get(key, {}).items()}
    shown = sorted(counts, key=lambda pair: -pair[1])[:MOST_BARS] if len(counts) > MOST_BARS else counts
    most, name, end = max(count for _, count in shown), min(width * 0.52, max(on.wide(label, 7.8) for label, _ in shown) + 0.6), 11.0
    left = sheet.say("seek.more.n", n=sheet.digits(str(len(counts) - len(shown)))) if len(counts) > len(shown) else ""
    on.text(x, y, width, " · ".join(filter(None, (sheet.head(key), left))), 9, bold=True)
    for at, (label, count) in enumerate(shown):
        line = y + 6 + at * STEP
        room = width - name - 3 - end
        on.text(x, line, name, label, 7.8, ink="ink-2")
        on.bar(x + name + 3, line + 0.6, room, 2.7, color("sunk"))
        on.bar(x + name + 3, line + 0.6, max(2.7, room * count / most), 2.7, color(tint(sheet, key, values.get(label, label)) or hue))
        on.text(x + width - end, line, end, sheet.digits(f"{count:,}"), 7.8, bold=True, align="R")


@dataclass(frozen=True)
class Table:
    on: Canvas
    sheet: Sheet

    @cached_property
    def _fit(self) -> tuple[float, list[float]]:
        """The largest size at which no word is broken and no row grows tall, and the width of each column at it."""
        first: tuple[float, list[float]] | None = None
        for size in SIZES:
            asked = needs(self.sheet, lambda text, bold, of=size: self.on.wide(text, of, bold=bold), 2 * PAD, CAP * size / SIZES[0])  # type: ignore[misc]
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
        places = [SIDE + sum(widths[:at]) for at in range(len(widths))]
        head = self._head(size, places, widths)
        yield head
        for row in self.sheet.rows:
            yield self._line(size, places, (columns, self.sheet.cells(row), row), head)
        if self.sheet.totals:
            yield self._line(size, places, (columns, self.sheet.total_cells(), None), head)

    def _head(self, size: float, places: Sequence[float], widths: Sequence[float]) -> Block:
        on, tall = self.on, size * POINT * LEADING
        cells = [on.lines(text, width - 2 * PAD + 0.2, size, bold=True, most=4) for text, width in zip(self.sheet.heads, widths, strict=True)]
        height = max(len(cell) for cell in cells) * tall + 2 * PAD

        def draw(y: float) -> None:
            on.bar(SIDE, y, LYING.full, height, color("sunk"), radius=2)
            for column, x, width, cell in zip(self.sheet.table.columns, places, widths, cells, strict=True):
                on.written(x + PAD, y + PAD, width - 2 * PAD, cell, size, bold=True, ink="ink-2", align=_side(column))

        return Block(height, draw)

    def _line(self, size: float, places: Sequence[float], told: tuple[Sequence[Column], Sequence[str], Row | None], head: Block) -> Block:
        on, tall, (columns, texts, row) = self.on, size * POINT * LEADING, told
        widths = self._fit[1]
        bold = [row is None or column.key == "learner" for column in columns]
        cells = [on.lines(text, width - 2 * PAD + 0.2, size, bold=strong, most=MOST_LINES) for text, width, strong in zip(texts, widths, bold, strict=True)]
        height = max(1, *(len(cell) for cell in cells)) * tall + 2 * PAD + 0.8

        def draw(y: float) -> None:
            for column, x, width, cell, strong in zip(columns, places, widths, cells, bold, strict=True):
                hue = tint(self.sheet, column.key, row.get(column.key)) if row else ""
                if hue and cell:
                    wide = min(width - 1, max(on.wide(line, size) for line in cell) + 3.2)
                    on.bar(x + PAD - 1.4, y + PAD - 0.5, wide, len(cell) * tall + 1, soft(color(hue), 0.2), radius=2.4)
                on.written(x + PAD, y + PAD, width - 2 * PAD, cell, size, bold=strong, ink=f"{hue}-ink" if hue else "ink", align=_side(column))
                if row and column.kind is ColumnKind.PERCENT:
                    _share(on, (x + PAD, y + PAD + tall + 0.3, width - 2 * PAD), row.get(column.key))
            on.line(SIDE, y + height, SIDE + LYING.full, y + height, color("line"))

        return Block(height, draw, head)


def _side(column: Column) -> str:
    return "R" if column.kind in NUMBERS else "L"


def _share(on: Canvas, place: tuple[float, float, float], value: object) -> None:
    """A percent as a thin bar under its number."""
    x, y, width = place
    if isinstance(value, int | float):
        on.bar(x, y, width, 0.9, color("sunk"))
        if value > 0:
            on.bar(x, y, max(0.9, width * min(100.0, value) / 100), 0.9, color("chart-4"))
