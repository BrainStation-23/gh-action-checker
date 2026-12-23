"""A drawn report as a workbook: a sheet for each part, with its line on top, bars in the shares and washes in the grid."""

from __future__ import annotations

import io
from datetime import datetime
from typing import Any, Final

from app.enums import Picture
from app.modules.reports.digests.files.rows import Laid, tables
from app.modules.reports.digests.model import Digest, Part
from app.modules.reports.draw import OFFICE_FONT
from app.modules.reports.draw.paint import color, color_of, hexed, soft
from app.support.say import Say

FONT: Final = {"font_name": OFFICE_FONT, "font_size": 10, "valign": "top"}
FIRST: Final = 3
"""The rows above the table: its title, its line, a gap."""
WIDEST: Final = 60
NAME: Final = 31
UNFIT: Final = str.maketrans(dict.fromkeys("[]:*?/\\'", " "))


def write(digest: Digest, say: Say, made: datetime) -> bytes:
    from xlsxwriter import Workbook  # type: ignore[import-untyped]

    out = io.BytesIO()
    safe = {"in_memory": True, "strings_to_formulas": False, "strings_to_urls": False, "strings_to_numbers": False}
    book = Workbook(out, safe)
    book.set_properties({"title": f"{digest.title} · {say(f'dig.{digest.name}')}"})
    parts = {part.key: part for part in digest.parts}
    names: set[str] = set()
    for laid in tables(say, digest):
        _sheet(book, laid, parts.get(laid.key), _free(laid.title, names))
    book.close()
    return out.getvalue()


def _free(title: str, names: set[str]) -> str:
    """A name a sheet may have, and that no other has yet."""
    name = title.translate(UNFIT).strip()[:NAME] or "1"
    number = 2
    while name.lower() in names:
        name = f"{name[: NAME - 3].rstrip()} {number}"
        number += 1
    names.add(name.lower())
    return name


def _sheet(book: Any, laid: Laid, part: Part | None, name: str) -> None:
    page = book.add_worksheet(name)
    page.hide_gridlines(2)
    page.write_string(0, 0, laid.title, book.add_format({**FONT, "font_size": 20, "bold": True}))
    page.write_string(1, 0, laid.says, book.add_format({**FONT, "font_color": f"#{hexed(color('ink-2'))}"}))
    head = book.add_format({**FONT, "bold": True, "bottom": 1, "bottom_color": f"#{hexed(color('line'))}", "text_wrap": True})
    plain = book.add_format({**FONT, "text_wrap": True, "indent": 1})
    for column, title in enumerate(laid.heads):
        page.write_string(FIRST, column, title, head)
        page.set_column(column, column, _width(laid, column))
    for line, cells in enumerate(laid.rows, FIRST + 1):
        for column, cell in enumerate(cells):
            if cell is not None:
                page.write(line, column, cell, plain)
    page.freeze_panes(FIRST + 1, 1)
    page.set_paper(9)
    page.fit_to_pages(1, 0)
    page.repeat_rows(FIRST)
    if not laid.rows:
        return
    for column in laid.shares:
        bar = f"#{hexed(soft(color('chart-4'), 0.45))}"
        page.conditional_format(FIRST + 1, column, FIRST + len(laid.rows), column, {"type": "data_bar", "bar_color": bar, "bar_solid": True, "bar_border_color": bar, "min_type": "num", "min_value": 0, "max_type": "num", "max_value": 100})
    if part and part.picture is Picture.GRID:
        _washes(book, page, part)


def _washes(book: Any, page: Any, part: Part) -> None:
    """The warmth of each cell, the same as in the picture."""
    for line, row in enumerate(part.marks, FIRST + 1):
        for index, cell in enumerate(row.parts, 1):
            if cell.value:
                page.write_number(line, index, round(cell.value, 1), book.add_format({**FONT, "bg_color": f"#{hexed(soft(color_of(cell), 0.4))}"}))


def _width(laid: Laid, index: int) -> int:
    longest = max((len(str(row[index])) for row in laid.rows if row[index] is not None), default=0)
    return min(WIDEST, max(12, longest + 2, min(24, len(laid.heads[index]) + 3)))
