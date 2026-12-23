"""A document as one web page that needs nothing else: it opens anywhere and prints well."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import datetime
from html import escape
from itertools import groupby
from typing import Final

from app.modules.reports.documents.model import Block, Document, Grid, Item, Split, Text
from app.modules.reports.draw.faces import web_faces
from app.modules.reports.draw.paint import color, hexed
from app.support.say import Say

STYLE: Final = """
:root { color-scheme: light dark; --ink: light-dark(#1c1e24, #eceef2); --soft: light-dark(#5b606c, #a5abb8); --line: light-dark(#e3e5ea, #33363e); --head: light-dark(#f5f6f8, #23262d); }
body { margin: 0 auto; max-width: 860px; padding: 48px 24px; font: 16px/1.6 Allo, "Potro Sans Bangla", system-ui, sans-serif; color: var(--ink); background: light-dark(#fff, #17191e); overflow-wrap: break-word; }
h1, h2 { font-family: "Allo Title", "Potro Sans Bangla", system-ui, sans-serif; font-weight: 600; line-height: 1.15; letter-spacing: -0.015em; }
h1 { margin: 0 0 8px; font-size: 2.5rem; } h2 { margin: 44px 0 6px; font-size: 1.6rem; } h3 { margin: 26px 0 6px; font-size: 1.05rem; }
p { margin: 0 0 10px; } .m, small { color: var(--soft); } .m { margin: 0 0 2px; font-size: 0.92rem; } small { display: block; font-size: 0.9rem; }
.i { display: grid; grid-template-columns: 2rem 1fr; margin: 0 0 8px; } .i > b { color: var(--soft); font-variant-numeric: tabular-nums; }
pre { padding: 16px 18px; border-radius: 14px; background: var(--head); font: 0.84rem/1.55 ui-monospace, Menlo, Consolas, "Potro Sans Bangla", monospace; white-space: pre-wrap; }
.t { overflow-x: auto; margin: 10px 0 18px; } table { width: 100%; border-collapse: collapse; font-size: 0.92rem; } th, td { padding: 9px 12px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
thead th { border: 0; background: var(--head); color: var(--soft); } thead th:first-child { border-radius: 12px 0 0 12px; } thead th:last-child { border-radius: 0 12px 12px 0; } tbody th { font-weight: 600; }
.b { display: inline-block; padding: 1px 9px; border-radius: 99px; background: color-mix(in oklab, var(--b) 22%, transparent); font-weight: 600; white-space: nowrap; }
.r { display: block; height: 5px; margin-top: 5px; border-radius: 9px; background: linear-gradient(90deg, var(--b) var(--s), var(--head) var(--s)); }
@media print { * { print-color-adjust: exact; } :root { color-scheme: light; } @page { size: A4; margin: 14mm; } body { padding: 0; font-size: 11px; } thead { display: table-header-group; } tr, .i { break-inside: avoid; } h2, h3 { break-after: avoid; } .s { break-before: page; } }
"""
TAGS: Final = {"h1": "h2", "h3": "h3", "p": "p", "code": "pre"}


def write(document: Document, say: Say, _made: datetime) -> bytes:
    body = "\n".join([f"<h1>{escape(document.title)}</h1>", *_parts(document)])
    head = f'<!doctype html><html lang="{say.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{escape(document.title)}</title>'
    return f"{head}<style>{web_faces(body)}{STYLE}</style>\n{body}\n</html>".encode()


def _parts(document: Document) -> Iterator[str]:
    """What follows a split stands in a part of its own, which starts a new page on paper."""
    for index, (_, held) in enumerate((key, list(blocks)) for key, blocks in groupby(document.blocks, lambda block: isinstance(block, Split)) if not key):
        yield f"<section{' class="s"' if index else ''}>{'\n'.join(map(_block, held))}</section>"


def _block(block: Block) -> str:
    match block:
        case Item(label, text, note):
            return f'<div class="i"><b>{escape(label)}</b><div>{escape(text)}{f"<small>{escape(note)}</small>" if note else ""}</div></div>'
        case Grid():
            head = "".join(f"<th>{escape(name)}</th>" for name in block.head)
            rows = "".join(f"<tr>{''.join(_cell(block, line, index) for index in range(len(row)))}</tr>" for line, row in enumerate(block.rows))
            return f'<div class="t"><table><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table></div>'
        case Text("meta", text):
            return f'<p class="m">{escape(text)}</p>'
        case Text(look, text):
            return f"<{TAGS[look]}>{escape(text)}</{TAGS[look]}>"
        case Split():
            return ""


def _cell(grid: Grid, line: int, index: int) -> str:
    text = escape(grid.rows[line][index])
    if index == grid.tinted:
        return f'<td><span class="b" style="--b:#{hexed(color(grid.hues[line]))}">{text}</span></td>'
    if index == grid.barred:
        return f'<td>{text}<i class="r" style="--b:#{hexed(color("chart-4"))};--s:{min(1, grid.shares[line]) * 100:.1f}%"></i></td>'
    return f"<td>{text}</td>" if index else f"<th>{text}</th>"
