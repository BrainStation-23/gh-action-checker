"""A report as one web page that needs nothing else: it opens anywhere and prints well."""

from __future__ import annotations

from collections.abc import Sequence
from html import escape
from typing import Final

from app.modules.reports.columns import NUMBERS
from app.modules.reports.files.sheet import Sheet

STYLE: Final = """
:root { color-scheme: light dark; --ink: light-dark(#1c1e24, #eceef2); --soft: light-dark(#5b606c, #a5abb8); --line: light-dark(#e3e5ea, #33363e); --head: light-dark(#f5f6f8, #23262d); }
body { margin: 0 auto; max-width: 1280px; padding: 40px 24px; font: 15px/1.55 system-ui, "Noto Sans Bengali", sans-serif; color: var(--ink); background: light-dark(#fff, #17191e); }
h1 { margin: 0 0 6px; font-size: 1.9rem; font-weight: 600; letter-spacing: -0.02em; }
p, dl { margin: 0 0 18px; color: var(--soft); }
dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; } dd { margin: 0; color: var(--ink); }
div { overflow-x: auto; } table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
th, td { padding: 9px 12px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; overflow-wrap: anywhere; }
thead th { position: sticky; top: 0; background: var(--head); font-weight: 600; white-space: nowrap; } tfoot td { font-weight: 600; }
.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
section + section { margin-top: 48px; break-before: page; }
@media print { @page { size: A4 landscape; margin: 12mm; } body { padding: 0; font-size: 11px; } thead { display: table-header-group; } tr { break-inside: avoid; } }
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


def _section(sheet: Sheet) -> str:
    marks = [' class="n"' if column.kind in NUMBERS else "" for column in sheet.table.columns]

    def line(cells: list[str], tag: str) -> str:
        return f"<tr>{''.join(f'<{tag}{mark}>{escape(cell)}</{tag}>' for cell, mark in zip(cells, marks, strict=True))}</tr>"

    filters = "".join(f"<dt>{escape(name)}</dt><dd>{escape(value)}</dd>" for name, value in sheet.filters())
    parts = [
        f"<section><h1>{escape(sheet.title)}</h1><p>{escape(sheet.about)}</p>{f'<dl>{filters}</dl>' if filters else ''}",
        f"<div><table><thead>{line(sheet.heads, 'th')}</thead><tbody>",
        *(line(sheet.cells(row), "td") for row in sheet.rows),
        f"</tbody>{f'<tfoot>{line(sheet.total_cells(), "td")}</tfoot>' if sheet.totals else ''}</table></div></section>",
    ]
    return "\n".join(parts)
