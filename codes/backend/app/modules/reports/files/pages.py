"""A report as one web page that needs nothing else: it opens anywhere and prints well."""

from __future__ import annotations

from collections.abc import Sequence
from html import escape
from typing import Final

from app.modules.reports.columns import NUMBERS, Column, Row
from app.modules.reports.draw.paint import color, hexed
from app.modules.reports.files.sheet import Sheet
from app.modules.reports.files.tints import TILES, figures, tint

STYLE: Final = """
:root { color-scheme: light dark; --ink: light-dark(#1c1e24, #eceef2); --soft: light-dark(#5b606c, #a5abb8); --line: light-dark(#e3e5ea, #33363e); --head: light-dark(#f5f6f8, #23262d); }
body { margin: 0 auto; max-width: 1280px; padding: 40px 24px; font: 15px/1.55 Geist, system-ui, "Noto Sans Bengali", sans-serif; color: var(--ink); background: light-dark(#fff, #17191e); }
h1 { margin: 0 0 6px; font-size: 1.9rem; font-weight: 600; letter-spacing: -0.02em; }
p, dl { margin: 0 0 18px; color: var(--soft); }
dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; } dd { margin: 0; color: var(--ink); }
div { overflow-x: auto; } table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
th, td { padding: 9px 12px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; overflow-wrap: break-word; }
thead th { position: sticky; top: 0; background: var(--head); font-weight: 600; white-space: nowrap; } tfoot td { font-weight: 600; }
.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.b { display: inline-block; padding: 1px 9px; border-radius: 99px; background: color-mix(in oklab, var(--b) 22%, transparent); font-weight: 600; white-space: nowrap; }
.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin: 0 0 24px; padding: 0; list-style: none; } .tiles li { padding: 11px 16px 13px; border-radius: 14px; background: color-mix(in oklab, var(--b) 15%, transparent); font-size: 0.86rem; } .tiles b { display: block; font-size: 1.6rem; font-weight: 500; line-height: 1.2; font-variant-numeric: tabular-nums; }
tbody th { font-weight: 600; } section + section { margin-top: 48px; break-before: page; }
@media print { * { print-color-adjust: exact; } @page { size: A4 landscape; margin: 12mm; } body { padding: 0; font-size: 11px; } thead { display: table-header-group; } tr { break-inside: avoid; } }
"""


def write(sheets: Sequence[Sheet]) -> bytes:
    first = sheets[0]
    parts = [
        f'<!doctype html><html lang="{first.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width">',
        f"<title>{escape(first.title)}</title><style>{STYLE}</style>",
        *(_section(sheet) for sheet in sheets),
        "</html>",
    ]
    return "\n".join(parts).encode()


def _hue(name: str) -> str:
    return f"--b:#{hexed(color(name))}"


def _cell(sheet: Sheet, column: Column, row: Row) -> str:
    text = escape(sheet.text(column, row.get(column.key)))
    if hue := tint(sheet, column.key, row.get(column.key)):
        return f'<td><span class="b" style="{_hue(hue)}">{text}</span></td>'
    return f"<td{_mark(column)}>{text}</td>"


def _mark(column: Column) -> str:
    return ' class="n"' if column.kind in NUMBERS else ""


def _line(sheet: Sheet, cells: Sequence[str], tag: str) -> str:
    return f"<tr>{''.join(f'<{tag}{_mark(column)}>{escape(cell)}</{tag}>' for cell, column in zip(cells, sheet.table.columns, strict=True))}</tr>"


def _section(sheet: Sheet) -> str:
    filters = "".join(f"<dt>{escape(name)}</dt><dd>{escape(value)}</dd>" for name, value in sheet.filters())
    tiles = "".join(f'<li style="{_hue(hue)}">{escape(name)}<b>{escape(value)}</b></li>' for (name, value), hue in zip(figures(sheet), TILES, strict=False))
    parts = [
        f"<section><h1>{escape(sheet.title)}</h1><p>{escape(sheet.about)}</p>{f'<dl>{filters}</dl>' if filters else ''}{f'<ul class="tiles">{tiles}</ul>' if tiles else ''}",
        f"<div><table><thead>{_line(sheet, sheet.heads, 'th')}</thead><tbody>",
        *(f"<tr>{''.join(_cell(sheet, column, row) for column in sheet.table.columns)}</tr>" for row in sheet.rows),
        f"</tbody>{f'<tfoot>{_line(sheet, sheet.total_cells(), "td")}</tfoot>' if sheet.totals else ''}</table></div></section>",
    ]
    return "\n".join(parts)
