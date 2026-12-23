"""A drawn report as one web page that needs nothing else: it opens anywhere, in the light and in the dark, and prints."""

from __future__ import annotations

from collections.abc import Callable, Iterator, Mapping
from datetime import datetime
from html import escape
from typing import Final

from app.enums import Picture
from app.modules.reports.digests.model import Digest, Mark, Part, is_half
from app.modules.reports.draw.faces import web_faces
from app.modules.reports.draw.paint import DAWN, HUES, SKY, WARM
from app.support.say import Say

LEAD: Final = ("next", "well", "people", "place", "facts")
STYLE: Final = """
:root { color-scheme: light dark; --ink: light-dark(#1b1d23, #eceef2); --soft: light-dark(#565b67, #b0b6c2); --line: light-dark(#e4e6ea, #33363e); --sunk: light-dark(#eff0f2, #2b2e35); --ground: light-dark(#fff, #17191e); }
* { box-sizing: border-box; margin: 0; padding: 0; } ul, ol { list-style: none; }
body { padding: 40px 24px 56px; font: 15px/1.5 Allo, "Potro Sans Bangla", system-ui, sans-serif; color: var(--ink); background: var(--ground); }
main { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 40px; margin: 0 auto; max-width: 980px; } main > * { grid-column: 1 / -1; } main > .half { grid-column: auto; }
h1, h2 { font: 600 1.7rem/1.2 "Allo Title", "Potro Sans Bangla", system-ui, sans-serif; } h2 { font-size: 1.35rem; } b { font-weight: 620; } small, .soft { color: var(--soft); font-size: 0.86rem; } small { display: block; line-height: 1.35; }
section { margin-top: 30px; padding-top: 24px; border-top: 1px solid var(--line); break-inside: avoid; } section > p { margin-top: 3px; color: var(--soft); } section > :last-child { margin-top: 16px; }
.lead { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 20px 36px; } .says { margin: 14px 0 6px; font-size: 1.85rem; line-height: 1.2; text-wrap: balance; }
.ring { display: grid; place-items: center; position: relative; width: var(--size, 104px); aspect-ratio: 1; margin: 0 auto; } .ring svg { position: absolute; inset: 0; fill: none; stroke: var(--sunk); stroke-width: 9; stroke-linecap: round; } .ring path + path { stroke: var(--b); } .ring b { font-size: calc(var(--size, 104px) * 0.2); font-weight: 520; }
.band { display: table; margin: -14px auto 0; padding: 3px 14px; border-radius: 99px; background: color-mix(in oklab, var(--b) 22%, var(--ground)); font-weight: 600; }
.dot { display: inline-block; width: 9px; height: 9px; margin-right: 8px; border-radius: 50%; background: var(--b); } .n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; font-weight: 620; }
.rows > li { display: grid; grid-template-columns: minmax(0, 13.5rem) minmax(0, 1fr) 4rem; align-items: center; gap: 4px 16px; padding: 5px 0; break-inside: avoid; }
.track { position: relative; height: 11px; border-radius: 99px; background: var(--sunk); } .track i { position: absolute; inset-block: 0; min-width: 5px; border-radius: 99px; background: var(--b); } .track .had { background: color-mix(in oklab, var(--ink) 32%, var(--ground)); }
.zones { display: flex; gap: 3px; background: none; } .zones u { flex: 0 0 auto; border-radius: 5px; background: color-mix(in oklab, var(--b) 26%, var(--ground)); } .zones i { width: 15px; height: 15px; inset-block: -2px auto; translate: -50%; border: 2px solid var(--ground); }
.key { display: flex; flex-wrap: wrap; gap: 4px 18px; margin-bottom: 12px; } .names { grid-column: 2 / -1; }
.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; } .tiles li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 14px; border-radius: 13px; background: color-mix(in oklab, var(--b) 13%, var(--ground)); } .tiles .big { display: block; font-size: 1.8rem; font-weight: 500; line-height: 1.25; }
.steps .track { height: 7px; } .steps li { margin-bottom: 7px; padding: 10px 14px; border-radius: 13px; background: color-mix(in oklab, var(--b) 13%, var(--ground)); } .steps .n { font-size: 1.25rem; font-weight: 520; }
.dials { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 18px; text-align: center; }
.days { display: flex; align-items: end; gap: 3px; height: 190px; } .days li { flex: 1 1 0; min-width: 0; font-size: 0.72rem; text-align: center; white-space: nowrap; } .days i { display: block; width: min(100%, 42px); min-height: 3px; margin: 2px auto 0; border-radius: 5px; background: var(--b); }
.grid { overflow-x: auto; } table { width: 100%; min-width: 640px; table-layout: fixed; border-spacing: 3px; font-size: 0.86rem; } th { font-weight: 450; text-align: left; } th:first-child { width: 11rem; } th:last-child:empty { width: 3.4rem; } thead th { font-size: 0.72rem; line-height: 1.2; text-align: center; vertical-align: bottom; color: var(--soft); } td { padding: 4px; border-radius: 7px; background: var(--sunk); text-align: center; } td[style] { background: color-mix(in oklab, var(--b) 36%, var(--ground)); } td.n { background: none; }
.fixes { columns: 2; column-gap: 40px; } .fixes > li { padding: 10px 0 14px; break-inside: avoid; } .fixes header { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 5px 12px; margin-bottom: 7px; } .fixes .track { height: 7px; } .fixes .n { font-size: 1.25rem; font-weight: 520; } .fixes p { overflow-wrap: anywhere; font-size: 0.86rem; }
footer { margin-top: 34px; color: var(--soft); font-size: 0.86rem; }
@media (max-width: 700px) { main { grid-template-columns: minmax(0, 1fr); } .lead { grid-template-columns: minmax(0, 1fr); } .fixes { columns: 1; } .rows > li { grid-template-columns: minmax(0, 1fr) auto; } .rows .track { grid-area: 2 / 1 / auto / -1; } .names { grid-column: 1 / -1; } .days { gap: 1px; } .days small { font-size: 0.6rem; } }
@media print { @page { size: A4; margin: 14mm; } :root { color-scheme: light; } body { padding: 0; font-size: 11px; } * { print-color-adjust: exact; } section { margin-top: 14px; padding-top: 12px; } .rows > li { padding: 2px 0; } .days { height: 150px; } .days i { zoom: 0.7; } }
"""


def _hue(mark: Mark) -> str:
    """The colour of a mark for its element, as the page knows it."""
    if mark.hue:
        light, strength, hue = HUES.get(mark.hue, HUES["grey"])
        return f"--b:oklch({light} {strength} {hue})"
    warmth = min(1.0, max(0.0, (mark.heat - 0.2) / 0.6))
    return f"--b:oklch({WARM[0]} {WARM[1]} {SKY + (DAWN - SKY) * warmth:.0f})"


def _percent(share: float) -> str:
    return f"{round(share * 100, 2)}%"


def _piece(one: float, other: float, kind: str = "") -> str:
    start, end = sorted((one, other))
    return f'<i{f' class="{kind}"' if kind else ""} style="left:{_percent(start)};width:{_percent(end - start)}"></i>'


def _named(mark: Mark) -> str:
    return f'<p><span class="dot"></span><b>{escape(mark.name)}</b>{f"<small>{escape(mark.note)}</small>" if mark.note else ""}</p>'


def _key(axes: tuple[Mark, ...]) -> str:
    return f'<p class="key">{"".join(f'<span class="soft" style="{_hue(axis)}"><span class="dot"></span>{escape(axis.name)} {escape(axis.text)}</span>' for axis in axes)}</p>'


def _ring(mark: Mark, size: int) -> str:
    way = "M18.9 81.1A44 44 0 1 1 81.1 81.1"
    drawn = f'<path d="{way}"/><path d="{way}" pathLength="100" stroke-dasharray="{round((mark.value or 0) * 100, 1)} 200"/>'
    return f'<div class="ring" style="--size:{size}px;{_hue(mark)}"><svg viewBox="0 0 100 100" aria-hidden="true">{drawn}</svg><b>{escape(mark.text)}</b></div>'


def _steps(digest: Digest, say: Say, part: Part) -> str:
    rows = (
        f'<li style="{_hue(mark)}"><p><b>{say.digits(f"{index}")}. {escape(mark.name)}</b><small>{escape(mark.note)}</small></p>'
        f'<span class="track">{_piece(0, mark.start, "had")}{_piece(mark.start, mark.value or 0)}</span><span class="n">{escape(mark.text)}</span></li>'
        for index, mark in enumerate(part.marks, 1)
    )
    return f'<ol class="rows steps">{"".join(rows)}</ol>'


def _scale(digest: Digest, say: Say, part: Part) -> str:
    bands = sorted(part.axes, key=lambda band: band.value or 0)
    ends = [*((band.value or 0) for band in bands[1:]), 1.0]
    zones = "".join(f'<u style="width:calc({_percent(end - (band.value or 0))} - 3px);{_hue(band)}"></u>' for band, end in zip(bands, ends, strict=True))
    marks = [*([digest.score] if digest.score and len(part.marks) > 1 else []), *part.marks]
    rows = (
        f'<li style="{_hue(mark)}"><span>{escape(mark.name)}</span><span class="track zones">{zones}<i style="left:{_percent(mark.value or 0)}"></i></span><span class="n">{escape(mark.text)}</span></li>'
        for mark in marks
    )
    return f'{_key(tuple(bands))}<ul class="rows">{"".join(rows)}</ul>'


def _facts(digest: Digest, say: Say, part: Part) -> str:
    return f'<ul class="tiles">{"".join(f'<li style="{_hue(mark)}"><p>{escape(mark.name)}<span class="big">{escape(mark.text)}</span><small>{escape(mark.note)}</small></p></li>' for mark in part.marks)}</ul>'


def _tiles(digest: Digest, say: Say, part: Part) -> str:
    return f'<ul class="tiles">{"".join(f'<li style="{_hue(mark)}">{_named(mark)}<span class="n">{escape(mark.text)}</span></li>' for mark in part.marks)}</ul>'


def _stairs(digest: Digest, say: Say, part: Part) -> str:
    score = digest.score
    whole = [Mark("whole", score.name, score.text, score.value, note=score.note, hue=score.hue)] if score else []
    falls = (part.marks[0].value or 0) < part.marks[0].start
    marks = [*part.marks, *whole] if falls else [*whole, *part.marks]
    rows = (
        f'<li style="{_hue(mark)}">{_named(mark)}<span class="track">{_piece(mark.start, mark.value or 0)}</span><span class="n">{escape(mark.text)}</span></li>'
        for mark in marks
    )
    return f'{_key(part.axes) if part.axes else ""}<ol class="rows">{"".join(rows)}</ol>'


def _grid(digest: Digest, say: Say, part: Part) -> str:
    heads = "".join(f"<th>{escape(axis.name)}</th>" for axis in part.axes)
    cells = (
        f'<tr><th>{escape(row.name)}</th>{''.join(f'<td style="{_hue(cell)}">{escape(cell.text)}</td>' if cell.value else '<td></td>' for cell in row.parts)}<td class="n">{escape(row.text)}</td></tr>'
        for row in part.marks
    )
    return f'<div class="grid"><table><thead><tr><th></th>{heads}<th></th></tr></thead><tbody>{"".join(cells)}</tbody></table></div>'


def _dials(digest: Digest, say: Say, part: Part) -> str:
    dials = (
        f"<li>{_ring(mark, 104)}<b>{escape(mark.name)}</b><small>{escape(mark.note)}</small><small>{escape(', '.join(one.name for one in mark.parts))}</small></li>"
        for mark in part.marks
    )
    return f'<ul class="dials">{"".join(dials)}</ul>'


def _columns(digest: Digest, say: Say, part: Part) -> str:
    most = max((day.value or 0 for day in part.marks), default=0) or 1
    every = -(-len(part.marks) // (6 if is_half(part) else 14))
    days = (
        f"<li>{escape(day.text) if day.value else ''}{''.join(f'<i style="height:{round(140 * (one.value or 0) / most)}px;{_hue(one)}"></i>' for one in reversed(day.parts))}"
        f"<small>{escape(day.name) if index % every == 0 else '&nbsp;'}</small></li>"
        for index, day in enumerate(part.marks)
    )
    return f'{_key(part.axes)}<ol class="days">{"".join(days)}</ol>'


def _holders(digest: Digest, say: Say, part: Part) -> str:
    def line(ring: Mark) -> str:
        names = ", ".join(one.name for one in ring.parts if one.value)
        return (
            f'<li style="{_hue(ring)}">{_named(ring)}<span class="track">{_piece(0, ring.value or 0)}</span><span class="n">{escape(ring.text)}</span><small class="names">{escape(names)}</small></li>'
        )

    return f'<ul class="rows">{"".join(map(line, part.marks))}</ul>'


def _fixes(digest: Digest, say: Say, part: Part) -> str:
    def line(mark: Mark) -> str:
        said = "".join(f'<p>{f'<b>{escape(one.name)}</b> ' if one.name else ''}<span class="soft">{escape(one.text)}</span></p>' for one in mark.parts)
        green = Mark("had", "", hue="green")
        track = f'<span class="track" style="{_hue(green)}">{_piece(0, mark.value or 0) if mark.value else ""}</span>'
        return f'<li style="{_hue(mark)}"><header><p><span class="dot"></span><b>{escape(mark.name)}</b></p><span class="n">{escape(mark.note)}</span>{track}<small>{escape(mark.text)}</small></header>{said}</li>'

    return f'<ol class="fixes">{"".join(map(line, part.marks))}</ol>'


DRAW: Final[Mapping[Picture, Callable[[Digest, Say, Part], str]]] = {
    Picture.SCALE: _scale,
    Picture.STEPS: _steps,
    Picture.FACTS: _facts,
    Picture.STAIRS: _stairs,
    Picture.GRID: _grid,
    Picture.DIALS: _dials,
    Picture.COLUMNS: _columns,
    Picture.HOLDERS: _holders,
    Picture.FIXES: _fixes,
    Picture.TILES: _tiles,
}


def _part(digest: Digest, say: Say, part: Part, half: str = "") -> str:
    says = f"<p>{escape(part.says)}</p>" if part.says else ""
    return f"<section{half}><h2>{escape(part.title)}</h2>{says}{DRAW[part.picture](digest, say, part)}</section>"


def _rest(digest: Digest, say: Say) -> Iterator[str]:
    """Two parts that need half the width stand side by side, as in the PDF."""
    rest = [part for part in digest.parts if part.key not in LEAD]
    while rest:
        part = rest.pop(0)
        if is_half(part) and rest and is_half(rest[0]):
            yield _part(digest, say, part, ' class="half"') + _part(digest, say, rest.pop(0), ' class="half"')
        else:
            yield _part(digest, say, part)


def _lead(digest: Digest) -> str:
    score = digest.score
    ring = f'<div style="{_hue(score)}">{_ring(score, 190)}<span class="band">{escape(score.note)}</span></div>' if score else ""
    told = f'<h1>{escape(digest.title)}</h1><small>{escape(digest.about)}</small><p class="says">{escape(digest.says)}</p><p>{escape(digest.more)}</p><small>{escape(digest.checked)}</small>'
    return f'<header class="lead">{ring}<div>{told}</div></header>'


def write(digest: Digest, say: Say, made: datetime) -> bytes:
    first = sorted((part for part in digest.parts if part.key in LEAD), key=lambda part: LEAD.index(part.key))
    body = "".join([*(_part(digest, say, part) for part in first), *_rest(digest, say)])
    lead = _lead(digest)
    left = "".join(f"<p>{escape(text)}</p>" for text in digest.left)
    kind = say(f"dig.{digest.name}")
    return (
        f'<!doctype html><html lang="{say.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
        f"<title>{escape(digest.title)} · {escape(kind)}</title><style>{web_faces(f"{lead}{body}")}{STYLE}</style><main>{lead}{body}"
        f"<footer>{left}<p>{escape(say('app'))} · {escape(kind)} · {say.full_day(made.isoformat())}</p></footer></main></html>"
    ).encode()
