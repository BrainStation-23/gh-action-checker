"""A report as a Word file on its side: its figures, what it was narrowed by, and a table whose first row comes back on every page."""

from __future__ import annotations

from collections.abc import Iterator, Sequence
from typing import Final

from app.enums import ColumnKind
from app.modules.reports.columns import NUMBERS, Row
from app.modules.reports.draw.canvas import LYING
from app.modules.reports.draw.office import Package, cell, pages, paragraph, row, run, table
from app.modules.reports.draw.paint import color, soft
from app.modules.reports.files.sheet import Sheet
from app.modules.reports.files.tints import TILES, figures, tint
from app.modules.reports.files.widths import forced, needs, shared

SIZES: Final = (9.0, 8.5, 8.0, 7.5, 7.0, 6.5, 6.0)
"""A table with many columns is written smaller. Points."""
PAD: Final = 1.5
CAP: Final = 45.0
POINT: Final = 0.3528
NARROW: Final = "ilj.,:;|()/ \u00a0"


def write(sheets: Sequence[Sheet]) -> bytes:
    first = sheets[0]
    title = first.title if len(sheets) == 1 else first.say("rep.title")
    head = paragraph(run(first.say("app"), 8.5, bold=True), "<w:r><w:tab/></w:r>", run(first.when, 8.5, ink="ink-3"), tab=LYING.full)
    foot = paragraph(run(title, 8.5, ink="ink-3"), "<w:r><w:tab/></w:r>", *pages(first.say("dig.page", n="{n}", all="{all}")), tab=LYING.full)
    body = "".join(part for index, sheet in enumerate(sheets) for part in _section(sheet, new=index > 0))
    return Package().pack(body, head, foot, title, first.lang, size=(LYING.wide, LYING.high))


def _section(sheet: Sheet, *, new: bool) -> Iterator[str]:
    yield paragraph(run(sheet.title, 24, bold=True), style="Heading1", after=2, page=new)
    yield paragraph(run(sheet.about, 9, ink="ink-3"), after=6)
    if told := list(sheet.filters()):
        yield paragraph(*(part for name, value in told for part in (run(f"{name}  ", 9, ink="ink-2"), run(f"{value}      ", 9, bold=True))), after=6)
    if tiles := figures(sheet):
        yield _tiles(tiles)
        yield paragraph(run(" ", 6))
    yield _table(sheet)


def _tiles(tiles: Sequence[tuple[str, str]]) -> str:
    wide = LYING.full / len(tiles)
    made = (
        cell(wide, paragraph(run(name, 8.5, ink="ink-2"), after=1), paragraph(run(value, 18)), fill=soft(color(hue), 0.16))
        for (name, value), hue in zip(tiles, TILES, strict=False)
    )
    return table([wide] * len(tiles), [row(made)], gap=2.4, pad=(1.8, 3.2))


def _wide(text: str, bold: bool, size: float) -> float:
    """About how wide a text is in Word, in millimetres: nothing here measures its font."""
    return sum(0.3 if letter in NARROW else 0.72 if letter.isupper() else 0.56 for letter in text) * size * POINT * (1.06 if bold else 1)


def _fit(sheet: Sheet) -> tuple[float, list[float]]:
    """The size of the text, and the width of each column."""
    for size in SIZES:
        asked = needs(sheet, lambda text, bold, points=size: _wide(text, bold, points), 2 * PAD, CAP)  # type: ignore[misc]
        if widths := shared(asked, LYING.full):
            return size, widths
    return SIZES[-1], forced(asked, LYING.full)


def _table(sheet: Sheet) -> str:
    size, widths = _fit(sheet)
    columns = sheet.table.columns

    def line(texts: Sequence[str], told: Row | None = None, *, first: bool = False) -> str:
        made = []
        for text, width, column in zip(texts, widths, columns, strict=True):
            hue = tint(sheet, column.key, told.get(column.key)) if told else ""
            strong = told is None or column.key == "learner" or bool(hue)
            ink = f"{hue}-ink" if hue else "ink-2" if first or column.kind in {ColumnKind.DAY, ColumnKind.MOMENT} else "ink"
            shown = f"\u00a0{text}\u00a0" if hue else text
            words = paragraph(run(shown, size, bold=strong, ink=ink, fill=soft(color(hue), 0.2) if hue else None), align="right" if column.kind in NUMBERS else "", keep=first)
            made.append(cell(width, words, fill=color("sunk") if first else None, top=True))
        return row(made, head=first)

    lines = [line(sheet.heads, first=True), *(line(sheet.cells(one), one) for one in sheet.rows)]
    if sheet.totals:
        lines.append(line(sheet.total_cells()))
    return table(widths, lines, pad=(1.1, PAD), ruled=True)
