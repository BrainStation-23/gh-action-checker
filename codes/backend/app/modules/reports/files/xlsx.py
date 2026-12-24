"""A workbook: the rows as a table that sorts and filters, and a second sheet that counts them with a chart."""

from __future__ import annotations

import io
from collections.abc import Sequence
from datetime import datetime
from typing import Any, Final

from app.enums import ColumnKind, ColumnTotal, Lang
from app.modules.reports.columns import NUMBERS, TIMES, Column, Row
from app.modules.reports.draw import OFFICE_FONT
from app.modules.reports.draw.paint import color, hexed, soft
from app.modules.reports.files.sheet import Sheet
from app.modules.reports.files.tints import GRAPHS, is_tinted, tint

FONT: Final = {"font_name": OFFICE_FONT, "font_size": 10, "valign": "top"}
RULE: Final = {"bottom": 1, "bottom_color": f"#{hexed(color('line'))}"}
SOFT: Final = f"#{hexed(color('ink-3'))}"
SUNK: Final = f"#{hexed(color('sunk'))}"
BAR: Final = f"#{hexed(soft(color('chart-4'), 0.4))}"
WIDEST: Final = 46
FIRST: Final = 4
"""The rows above the table: its title, what it holds, its filters, a gap."""
PARTS: Final = "#,##0.0#"
CLOSE: Final = 0.06
"""How far apart two ways to round one total may be."""
MONTHS: Final = {Lang.EN: "[$-409]", Lang.BN: "[$-845]"}
"""The language the months are named in, whatever the machine speaks."""
FORMATS: Final = {
    ColumnKind.NUMBER: "#,##0",
    ColumnKind.PERCENT: "0.0%",
    ColumnKind.DAY: "d mmm yyyy",
    ColumnKind.MOMENT: "d mmm yyyy, hh:mm",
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


def _is_plain(sheet: Sheet, column: Column) -> bool:
    """Whether a formula over the column gives its total. It does not where a row stands in several groups, or a repo counts once."""
    numbers = [value for row in sheet.rows if isinstance(value := row.get(column.key), int | float)]
    whole = sum(numbers) if column.total is ColumnTotal.SUM else sum(numbers) / max(1, len(numbers))
    return abs(whole - sheet.totals.get(column.key, 0)) < CLOSE


def _format(sheet: Sheet, column: Column) -> str:
    """A column that has parts of a number shows them in every row."""
    if column.kind is ColumnKind.NUMBER and any(isinstance(row.get(column.key), float) for row in sheet.rows):
        return PARTS
    return FORMATS.get(column.kind, "@")


def _width(sheet: Sheet, column: Column) -> int:
    longest = max((len(sheet.text(column, row.get(column.key))) for row in sheet.rows), default=0)
    return min(WIDEST, max(len(sheet.head(column.key)) + 5, longest + 2))


def _tinted(book: Any, sheet: Sheet, column: Column, row: Row) -> Any:
    """The look of a cell that says good or bad; nothing for any other."""
    hue = tint(sheet, column.key, row.get(column.key))
    if not hue:
        return None
    return book.add_format({**FONT, **RULE, "bg_color": f"#{hexed(soft(color(hue), 0.2))}", "font_color": f"#{hexed(color(f'{hue}-ink'))}", "bold": True})


def _column(book: Any, page: Any, sheet: Sheet, index: int, column: Column) -> dict[str, Any]:
    """Writes the values of one column, and says how its head and its total look."""
    side = "right" if column.kind in NUMBERS else "left"
    form = book.add_format({**FONT, **RULE, "num_format": f"{MONTHS[sheet.lang] if column.kind in TIMES else ''}{_format(sheet, column)}", "text_wrap": column.kind not in NUMBERS | TIMES, "bold": column.key == "learner", "align": side})
    page.set_column(index, index, _width(sheet, column), form)
    head = book.add_format({**FONT, "bold": True, "text_wrap": True, "bg_color": SUNK, "align": side})
    total = {ColumnTotal.SUM: "sum", ColumnTotal.MEAN: "average"}.get(column.total)
    for line, row in enumerate(sheet.rows, FIRST + 1):
        value = _value(sheet, column, row)
        if value is not None:
            page.write(line, index, value, _tinted(book, sheet, column, row) or form)
    told = {"header": sheet.head(column.key), "format": form, "header_format": head}
    return {**told, "total_function": total, "total_value": _total(sheet, column)} if total and _is_plain(sheet, column) else told


def _table(book: Any, sheet: Sheet) -> None:
    page = book.add_worksheet(sheet.title[:31])
    page.hide_gridlines(2)
    page.write_string(0, 0, sheet.title, book.add_format({**FONT, "font_size": 20, "bold": True}))
    page.write_string(1, 0, sheet.about, book.add_format({**FONT, "font_color": SOFT}))
    page.write_string(2, 0, " · ".join(f"{name}: {value}" for name, value in sheet.filters()), book.add_format({**FONT, "font_color": SOFT}))
    columns = [_column(book, page, sheet, index, column) for index, column in enumerate(sheet.table.columns)]
    for line, high in enumerate((30, 18, 18, 8)):
        page.set_row(line, high, book.add_format(FONT))
    is_summed = bool(sheet.totals)
    if is_summed and not columns[0].get("total_function"):
        columns[0]["total_string"] = sheet.say("total")
    last = FIRST + max(1, len(sheet.rows)) + int(is_summed)
    page.add_table(FIRST, 0, last, len(columns) - 1, {"columns": columns, "total_row": is_summed, "style": None})
    for index, column in enumerate(sheet.table.columns):
        if index and column.key in sheet.totals and "total_function" not in columns[index]:
            page.write_number(last, index, _total(sheet, column), columns[index]["format"])
    page.freeze_panes(FIRST + 1, 1)
    page.set_landscape()
    page.set_paper(9)
    page.fit_to_pages(1, 0)
    page.repeat_rows(FIRST)
    for index, column in enumerate(sheet.table.columns):
        if column.kind in NUMBERS and sheet.rows:
            bar = {"type": "data_bar", "bar_color": BAR, "bar_solid": True, "bar_border_color": BAR, "min_type": "num", "min_value": 0}
            page.conditional_format(FIRST + 1, index, FIRST + len(sheet.rows), index, bar)


def _painted(sheet: Sheet, key: str, labels: Sequence[str], hue: str) -> dict[str, Any]:
    """The bars of a graph, in one colour, or each in its own where the values say good or bad."""
    fill = {"fill": {"color": f"#{hexed(color(hue))}"}}
    if not is_tinted(sheet, key):
        return fill
    values = {label: value for value, label in sheet.table.labels.get(key, {}).items()}
    return {**fill, "points": [{"fill": {"color": f"#{hexed(color(tint(sheet, key, values.get(label, label)) or 'grey'))}"}} for label in labels]}


def _counts(book: Any, sheet: Sheet) -> None:
    name = sheet.say("rep.counts")[:31]
    page = book.add_worksheet(name)
    page.hide_gridlines(2)
    bold, plain = book.add_format({**FONT, "bold": True, "bottom": 1}), book.add_format(FONT)
    page.set_column(0, 0, 38)
    page.set_column(1, 1, 10)
    line = 0
    for index, (key, counts) in enumerate(sheet.counts.items()):
        page.write_string(line, 0, sheet.head(key), bold)
        page.write_string(line, 1, sheet.say("rep.rows"), bold)
        for step, (label, count) in enumerate(counts, 1):
            page.write_string(line + step, 0, label, plain)
            page.write_number(line + step, 1, count, plain)
        chart = book.add_chart({"type": "bar"})
        where = [name, line + 1, 0, line + len(counts), 0], [name, line + 1, 1, line + len(counts), 1]
        chart.add_series({"categories": where[0], "values": where[1], **_painted(sheet, key, [label for label, _ in counts], GRAPHS[index % len(GRAPHS)]), "gap": 45, "data_labels": {"value": True, "font": {"name": OFFICE_FONT}}})
        chart.set_title({"name": sheet.head(key), "overlay": False, "name_font": {"name": OFFICE_FONT, "size": 12}})
        chart.set_legend({"none": True})
        chart.set_y_axis({"reverse": True, "num_font": {"name": OFFICE_FONT}, "line": {"none": True}})
        chart.set_x_axis({"visible": False, "major_gridlines": {"visible": False}})
        chart.set_size({"width": 520, "height": 90 + 26 * len(counts)})
        page.insert_chart(sum(max(len(one) + 3, 6 + len(one) * 26 // 18) for one in list(sheet.counts.values())[:index]), 3, chart)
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
