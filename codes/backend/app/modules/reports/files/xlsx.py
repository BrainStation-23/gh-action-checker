"""A workbook: the rows as a table that sorts and filters, and a second sheet that counts them with a chart."""

from __future__ import annotations

import io
from collections.abc import Sequence
from datetime import datetime
from typing import Any, Final

from app.enums import ColumnKind, ColumnTotal
from app.modules.reports.columns import NUMBERS, TIMES, Column, Row
from app.modules.reports.files.sheet import Sheet

FONT: Final = {"font_name": "Calibri", "font_size": 11, "valign": "top"}
ACCENT: Final = "#D14A00"
WIDEST: Final = 60
FIRST: Final = 4
"""The rows above the table: its title, what it holds, its filters, a gap."""
FORMATS: Final = {
    ColumnKind.NUMBER: "#,##0.##",
    ColumnKind.PERCENT: "0.0%",
    ColumnKind.DAY: "yyyy-mm-dd",
    ColumnKind.MOMENT: "yyyy-mm-dd hh:mm",
}


def _value(sheet: Sheet, column: Column, row: Row) -> str | float | datetime | None:
    value = row.get(column.key)
    if value is None or value == []:
        return None
    if column.kind is ColumnKind.PERCENT and isinstance(value, int | float):
        return value / 100
    if column.kind in TIMES:
        return datetime.fromisoformat(str(value)).replace(tzinfo=None)
    return value if isinstance(value, int | float) else sheet.text(column, value)


def _total(sheet: Sheet, column: Column) -> float:
    """What a reader that does not calculate shows under the column."""
    return sheet.totals.get(column.key, 0) / (100 if column.kind is ColumnKind.PERCENT else 1)


def _width(sheet: Sheet, column: Column) -> int:
    longest = max((len(sheet.text(column, row.get(column.key))) for row in sheet.rows), default=0)
    return min(WIDEST, max(len(sheet.head(column.key)) + 5, longest + 2))


def _table(book: Any, sheet: Sheet) -> None:
    page = book.add_worksheet(sheet.title[:31])
    page.hide_gridlines(2)
    page.write_string(0, 0, sheet.title, book.add_format({**FONT, "font_size": 18, "bold": True}))
    page.write_string(1, 0, sheet.about, book.add_format({**FONT, "font_color": "#5B606C"}))
    page.write_string(2, 0, " · ".join(f"{name}: {value}" for name, value in sheet.filters()), book.add_format({**FONT, "font_color": "#5B606C"}))
    columns = []
    for at, column in enumerate(sheet.table.columns):
        form = book.add_format({**FONT, "num_format": FORMATS.get(column.kind, "@"), "text_wrap": column.wide, "align": "right" if column.kind in NUMBERS else "left"})
        page.set_column(at, at, _width(sheet, column), form)
        total = {ColumnTotal.SUM: "sum", ColumnTotal.MEAN: "average"}.get(column.total)
        columns.append({"header": sheet.head(column.key), "format": form, "header_format": form, **({"total_function": total, "total_value": _total(sheet, column)} if total else {})})
        for line, row in enumerate(sheet.rows, FIRST + 1):
            value = _value(sheet, column, row)
            if value is not None:
                page.write(line, at, value, form)
    if not columns[0].get("total_function"):
        columns[0]["total_string"] = sheet.say("total")
    page.add_table(
        FIRST, 0, FIRST + max(1, len(sheet.rows)) + 1, len(columns) - 1, {"columns": columns, "total_row": True, "style": "Table Style Light 1"}
    )
    page.freeze_panes(FIRST + 1, 1)
    page.set_landscape()
    page.set_paper(9)
    page.fit_to_pages(1, 0)
    page.repeat_rows(FIRST)
    for at, column in enumerate(sheet.table.columns):
        if column.kind in NUMBERS and sheet.rows:
            bar = {"type": "data_bar", "bar_color": "#F3B08C", "bar_solid": True, "bar_border_color": "#F3B08C", "min_type": "num", "min_value": 0}
            page.conditional_format(FIRST + 1, at, FIRST + len(sheet.rows), at, bar)


def _counts(book: Any, sheet: Sheet) -> None:
    name = sheet.say("rep.counts")[:31]
    page = book.add_worksheet(name)
    page.hide_gridlines(2)
    bold, plain = book.add_format({**FONT, "bold": True, "bottom": 1}), book.add_format(FONT)
    page.set_column(0, 0, 38)
    page.set_column(1, 1, 10)
    line = 0
    for at, (key, counts) in enumerate(sheet.counts.items()):
        page.write_string(line, 0, sheet.head(key), bold)
        page.write_string(line, 1, sheet.say("rep.rows"), bold)
        for step, (label, count) in enumerate(counts, 1):
            page.write_string(line + step, 0, label, plain)
            page.write_number(line + step, 1, count, plain)
        chart = book.add_chart({"type": "bar"})
        where = [name, line + 1, 0, line + len(counts), 0], [name, line + 1, 1, line + len(counts), 1]
        chart.add_series({"categories": where[0], "values": where[1], "fill": {"color": ACCENT}, "gap": 45, "data_labels": {"value": True}})
        chart.set_title({"name": sheet.head(key), "overlay": False, "name_font": {"size": 12}})
        chart.set_legend({"none": True})
        chart.set_y_axis({"reverse": True, "line": {"none": True}})
        chart.set_x_axis({"visible": False, "major_gridlines": {"visible": False}})
        chart.set_size({"width": 520, "height": 90 + 26 * len(counts)})
        page.insert_chart(sum(max(len(one) + 3, 6 + len(one) * 26 // 18) for one in list(sheet.counts.values())[:at]), 3, chart)
        line += max(len(counts) + 3, 6 + len(counts) * 26 // 18)


def write(sheets: Sequence[Sheet]) -> bytes:
    from xlsxwriter import Workbook  # type: ignore[import-untyped]

    out = io.BytesIO()
    safe = {"in_memory": True, "strings_to_formulas": False, "strings_to_urls": False, "strings_to_numbers": False}
    book = Workbook(out, safe)
    for sheet in sheets:
        _table(book, sheet)
    if len(sheets) == 1 and sheets[0].counts:
        _counts(book, sheets[0])
    book.close()
    return out.getvalue()
