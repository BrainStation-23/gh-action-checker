"""The tables of a document as a workbook: a sheet for each, to sort and filter."""

from __future__ import annotations

import io
import re
from datetime import datetime
from typing import Any, Final

from app.modules.reports.documents.model import Document, Tab
from app.modules.reports.draw import OFFICE_FONT
from app.modules.reports.draw.paint import color, hexed
from app.support.say import Say

FONT: Final = {"font_name": OFFICE_FONT, "font_size": 10, "valign": "top"}
RULE: Final = {"bottom": 1, "bottom_color": f"#{hexed(color('line'))}"}
NOT_IN_NAME: Final = re.compile(r"[\[\]:*?/\\]")
LONGEST_NAME: Final = 31


def _sheet(book: Any, tab: Tab) -> None:
    page = book.add_worksheet(NOT_IN_NAME.sub(" ", tab.name)[:LONGEST_NAME])
    page.hide_gridlines(2)
    text = book.add_format({**FONT, **RULE, "text_wrap": True})
    first = book.add_format({**FONT, **RULE, "text_wrap": True, "bold": True})
    figure = book.add_format({**FONT, **RULE, "num_format": "#,##0.##", "align": "right"})
    head = book.add_format({**FONT, "bold": True, "text_wrap": True, "bg_color": f"#{hexed(color('sunk'))}"})
    for index, width in enumerate(tab.widths):
        page.set_column(index, index, width)
    for index, name in enumerate(tab.head):
        page.write_string(0, index, name, head)
    for line, row in enumerate(tab.rows, 1):
        for index, value in enumerate(row):
            if isinstance(value, str):
                page.write_string(line, index, value, text if index else first)
            elif value is None:
                page.write_blank(line, index, None, text)
            else:
                page.write_number(line, index, value, figure)
    page.freeze_panes(1, 1)
    if tab.rows and len(tab.head) > 1:
        page.autofilter(0, 0, len(tab.rows), len(tab.head) - 1)
    page.set_landscape()
    page.set_paper(9)
    page.fit_to_pages(1, 0)
    page.repeat_rows(0)


def write(document: Document, _say: Say, _made: datetime) -> bytes:
    from xlsxwriter import Workbook  # type: ignore[import-untyped]

    out = io.BytesIO()
    book = Workbook(out, {"in_memory": True, "strings_to_formulas": False, "strings_to_urls": False, "strings_to_numbers": False})
    book.set_properties({"title": document.title})
    for tab in document.tabs:
        _sheet(book, tab)
    book.close()
    return out.getvalue()
