"""A report as one web page that needs nothing else: it opens anywhere and prints well."""

from __future__ import annotations

from collections.abc import Sequence
from html import escape
from typing import Final

from app.modules.reports.columns import NUMBERS, TIMES, Column, Row
from app.modules.reports.draw.faces import web_faces
from app.modules.reports.draw.paint import color, hexed
from app.modules.reports.files.sheet import Sheet
from app.modules.reports.files.tints import TILES, figures, tint

ONE_LINE: Final = 34
STYLE: Final = """
:root { color-scheme: light dark; --ink: light-dark(#1c1e24, #eceef2); --soft: light-dark(#5b606c, #a5abb8); --line: light-dark(#e3e5ea, #33363e); --head: light-dark(#f5f6f8, #23262d); }
body { margin: 0 auto; max-width: 1680px; padding: 40px 24px; font: 15px/1.55 Allo, "Potro Sans Bangla", system-ui, sans-serif; color: var(--ink); background: light-dark(#fff, #17191e); }
h1 { margin: 0 0 4px; font: 600 2.6rem/1.15 "Allo Title", "Potro Sans Bangla", system-ui, sans-serif; letter-spacing: -0.015em; }
p, dl { margin: 0 0 18px; color: var(--soft); }
dl { display: flex; flex-wrap: wrap; gap: 8px; } dl div { display: flex; gap: 8px; padding: 4px 14px; border-radius: 99px; background: var(--head); font-size: 0.88rem; } dd { margin: 0; color: var(--ink); font-weight: 600; }
.table { overflow-x: auto; } table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
th, td { padding: 9px 12px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; overflow-wrap: break-word; }
thead th { background: var(--head); color: var(--soft); font-weight: 600; white-space: nowrap; } thead th:first-child { border-radius: 12px 0 0 12px; } thead th:last-child { border-radius: 0 12px 12px 0; } thead th { border: 0; } .w { min-width: 17rem; } .o { white-space: nowrap; } tfoot td { font-weight: 600; }
.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.b { display: inline-block; padding: 1px 9px; border-radius: 99px; background: color-mix(in oklab, var(--b) 22%, transparent); font-weight: 600; white-space: nowrap; }
.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin: 0 0 24px; padding: 0; list-style: none; } .tiles li { padding: 11px 16px 13px; border-radius: 14px; background: color-mix(in oklab, var(--b) 15%, transparent); font-size: 0.86rem; } .tiles b { display: block; font-size: 1.9rem; font-weight: 500; line-height: 1.2; font-variant-numeric: tabular-nums; }
.when { color: var(--soft); font-variant-numeric: tabular-nums; white-space: nowrap; } tbody th { font-weight: 600; } section + section { margin-top: 48px; break-before: page; }
@media print { * { print-color-adjust: exact; } @page { size: A4 landscape; margin: 12mm; } body { padding: 0; font-size: 11px; } thead { display: table-header-group; } tr { break-inside: avoid; } }
"""


def write(sheets: Sequence[Sheet]) -> bytes:
    first = sheets[0]
    body = "\n".join(_section(sheet) for sheet in sheets)
    parts = [
        f'<!doctype html><html lang="{first.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width">',
        f"<title>{escape(first.title)}</title><style>{web_faces(body)}{STYLE}</style>",
        body,
        "</html>",
    ]
    return "\n".join(parts).encode()


def _hue(name: str) -> str:
    return f"--b:#{hexed(color(name))}"


def _cell(sheet: Sheet, column: Column, row: Row, kind: str) -> str:
    text = escape(sheet.text(column, row.get(column.key)))
    if hue := tint(sheet, column.key, row.get(column.key)):
        return f'<td><span class="b" style="{_hue(hue)}">{text}</span></td>'
    tag = "th" if column.key == "learner" else "td"
    return f"<{tag}{kind}>{text}</{tag}>"


def _kind(sheet: Sheet, column: Column) -> str:
    """How the cells of a column behave: a short text stays on its line, a long one gets room to run."""
    if column.kind in NUMBERS or column.kind in TIMES:
        return _mark(column)
    longest = max((len(sheet.text(column, row.get(column.key))) for row in sheet.rows), default=0)
    return ' class="w"' if longest > ONE_LINE else ' class="o"'


def _mark(column: Column) -> str:
    return ' class="n"' if column.kind in NUMBERS else ' class="when"' if column.kind in TIMES else ""


def _line(sheet: Sheet, cells: Sequence[str], tag: str) -> str:
    return f"<tr>{''.join(f'<{tag}{_mark(column)}>{escape(cell)}</{tag}>' for cell, column in zip(cells, sheet.table.columns, strict=True))}</tr>"


def _section(sheet: Sheet) -> str:
    filters = "".join(f"<div><dt>{escape(name)}</dt><dd>{escape(value)}</dd></div>" for name, value in sheet.filters())
    tiles = "".join(f'<li style="{_hue(hue)}">{escape(name)}<b>{escape(value)}</b></li>' for (name, value), hue in zip(figures(sheet), TILES, strict=False))
    kinds = [_kind(sheet, column) for column in sheet.table.columns]
    parts = [
        f"<section><h1>{escape(sheet.title)}</h1><p>{escape(sheet.about)}</p>{f'<dl>{filters}</dl>' if filters else ''}{f'<ul class="tiles">{tiles}</ul>' if tiles else ''}",
        f'<div class="table"><table><thead>{_line(sheet, sheet.heads, "th")}</thead><tbody>',
        *(f"<tr>{''.join(_cell(sheet, column, row, kind) for column, kind in zip(sheet.table.columns, kinds, strict=True))}</tr>" for row in sheet.rows),
        f"</tbody>{f'<tfoot>{_line(sheet, sheet.total_cells(), "td")}</tfoot>' if sheet.totals else ''}</table></div></section>",
    ]
    return "\n".join(parts)
