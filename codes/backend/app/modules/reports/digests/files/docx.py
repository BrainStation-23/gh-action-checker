"""A drawn report as a Word file: words and numbers as text to change, in tables whose rows stay whole, and small pictures."""

from __future__ import annotations

from collections.abc import Callable, Iterator, Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime
from itertools import batched
from typing import Final

from app.enums import Picture
from app.modules.reports.digests.files import images
from app.modules.reports.digests.files.canvas import FULL
from app.modules.reports.digests.files.office import Package, cell, field, paragraph, row, run, table
from app.modules.reports.digests.files.paint import color, color_of, hexed, soft
from app.modules.reports.digests.files.pictures import WASH
from app.modules.reports.digests.model import Digest, Mark, Part
from app.modules.reports.digests.say import Say

RING: Final = 40.0
RINGS: Final = 4
"""Rings beside each other."""
LEAD: Final = frozenset({"next", "facts", "people", "place"})
MOST_LABELS: Final = 14


@dataclass(frozen=True, slots=True)
class Desk:
    say: Say
    digest: Digest
    held: Package


def write(digest: Digest, say: Say, made: datetime) -> bytes:
    desk = Desk(say, digest, Package())
    kind = say(f"dig.{digest.name}")
    head = paragraph(run(f"{kind} · {digest.title}", 8.5, bold=True), "<w:r><w:tab/></w:r>", run(digest.checked, 8.5, ink="ink-3"), tab=FULL)
    before, _, after = say.words["dig.page"].partition("{n}")
    between, _, end = after.partition("{all}")
    page = (run(before, 8.5, ink="ink-3"), field("PAGE", 8.5, "ink-3"), run(between, 8.5, ink="ink-3"), field("NUMPAGES", 8.5, "ink-3"), run(end, 8.5, ink="ink-3"))
    foot = paragraph(run(say("app"), 8.5, ink="ink-3"), "<w:r><w:tab/></w:r>", *page, tab=FULL)
    return desk.held.pack("".join(_body(desk)), head, foot, f"{digest.title} · {kind}", say.lang)


def _body(desk: Desk) -> Iterator[str]:
    parts = {part.key: part for part in desk.digest.parts}
    yield _lead(desk)
    for key in ("next", "facts", "people", "place"):
        if key in parts:
            yield from _titled(desk, parts[key])
    yield from (paragraph(run(text, 8, ink="ink-3"), before=8) for text in desk.digest.left)
    for key, part in parts.items():
        if key not in LEAD:
            yield from _titled(desk, part)


def _titled(desk: Desk, part: Part) -> Iterator[str]:
    yield paragraph(run(part.title, 12.5, bold=True), style="Heading2", before=14, after=2, keep=True, edge=True)
    if part.says:
        yield paragraph(run(part.says, 9, ink="ink-2"), after=5, keep=True)
    yield from DRAW[part.picture](desk, part)
    yield paragraph(run(" ", 2))


def _lead(desk: Desk) -> str:
    digest, score = desk.digest, desk.digest.score
    told = (
        paragraph(run(digest.title, 15, bold=True), style="Heading1"),
        paragraph(run(digest.about, 8.5, ink="ink-3"), after=8),
        paragraph(run(digest.says, 17), after=5),
        paragraph(run(digest.more, 9.5, ink="ink-2"), after=2),
        paragraph(run(digest.checked, 8.5, ink="ink-3")),
    )
    if not score:
        return "".join(told)
    drawn = images.ring(RING, score.value or 0, color(score.hue), score.text, desk.say.lang)
    face = desk.held.picture(drawn, RING, RING, f"{score.name}: {score.text}")
    out_of = paragraph(run(f"{desk.say('dig.out', n=100)} · ", 8.5, ink="ink-3"), run(score.note, 9.5, bold=True, ink=f"{score.hue}-ink"), align="center")
    left = RING + 12
    return table([left, FULL - left], [row([cell(left, paragraph(face, align="center"), out_of), cell(FULL - left, *told)])])


def _named(mark: Mark, *, note: str | None = None, ink: str = "ink") -> list[str]:
    """A spot in the colour of a mark, its name, and a word on it."""
    said = mark.note if note is None else note
    lines = [paragraph(_spot(mark), run(mark.name, 9, bold=True, ink=ink))]
    return [*lines, paragraph(run(said, 7.5, ink="ink-3"))] if said else lines


def _spot(mark: Mark) -> str:
    return f'<w:r><w:rPr><w:color w:val="{hexed(color_of(mark))}"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">● </w:t></w:r>'


def _figure(text: str, size: float = 9.5, *, ink: str = "ink") -> str:
    return paragraph(run(text, size, bold=True, ink=ink), align="right")


def _steps(desk: Desk, part: Part) -> Iterator[str]:
    widths, long = (64.0, 86.0, 14.0, 18.0), 83.0

    def line(place: int, mark: Mark) -> str:
        fill, wash = color_of(mark), soft(color_of(mark), WASH)
        had, value = mark.start, mark.value or 0
        drawn = images.strip(long, 2.4, [(0, had, soft(color("ink-3"), 0.4)), (had, value, fill)], track=soft(color("ink-3"), 0.14))
        name = paragraph(run(f"{desk.say.digits(f'{place}')}. {mark.name}", 9.5, bold=True))
        cells = (
            cell(widths[0], name, paragraph(run(mark.note, 7.5, ink="ink-2")), fill=wash),
            cell(widths[1], paragraph(desk.held.picture(drawn, long, 2.4, f"{mark.name}: {mark.text}")), fill=wash),
            cell(widths[2], paragraph(run(desk.say.number(value * 100), 8, ink="ink-2"), align="right"), fill=wash),
            cell(widths[3], _figure(mark.text, 13), fill=wash),
        )
        return row(cells)

    yield table(widths, [line(place, mark) for place, mark in enumerate(part.marks, 1)], pad=(1.2, 1.4))


def _scale(desk: Desk, part: Part) -> Iterator[str]:
    """A line for each person: the bands as a strip, and a spot where they stand."""
    bands = sorted(part.axes, key=lambda band: band.value or 0)
    ends = [*((band.value or 0) for band in bands[1:]), 1.0]
    zones = [(band.value or 0, end - 0.006, soft(color(band.hue), 0.26)) for band, end in zip(bands, ends, strict=True)]
    widths = (52.0, 92.0, 14.0, 24.0)
    legend = [piece for band in bands for piece in (_spot(band), run(f"{band.name}: {band.text}    ", 8, ink=f"{band.hue}-ink"))]
    yield paragraph(*legend, after=4, keep=True)
    mean = desk.digest.score if len(part.marks) > 1 else None

    def line(mark: Mark, *, bold: bool = False) -> str:
        drawn = images.strip(89, 3.4, zones, dot=(mark.value or 0, color(mark.hue)))
        cells = (
            cell(widths[0], paragraph(run(mark.name, 9, bold=bold))),
            cell(widths[1], paragraph(desk.held.picture(drawn, 89, 3.4, f"{mark.name}: {mark.text}"))),
            cell(widths[2], _figure(mark.text)),
            cell(widths[3], paragraph(run(mark.note, 8, bold=True, ink=f"{mark.hue}-ink"))),
        )
        return row(cells)

    yield table(widths, [*([line(mean, bold=True)] if mean else []), *(line(mark) for mark in part.marks)], pad=(0.7, 0.8))


def _facts(desk: Desk, part: Part) -> Iterator[str]:
    wide = FULL / len(part.marks)
    cells = [
        cell(wide, paragraph(run(mark.name, 8.5, ink="ink-2")), paragraph(run(mark.text, 18)), paragraph(run(mark.note, 8, ink="ink-2")), fill=soft(color_of(mark), WASH))
        for mark in part.marks
    ]
    yield table([wide] * len(cells), [row(cells)], gap=2, pad=(1.6, 2.4))


def _stairs(desk: Desk, part: Part) -> Iterator[str]:
    score = desk.digest.score
    falls = (part.marks[0].value or 0) < part.marks[0].start
    whole = [Mark("whole", score.name, score.text, score.value, note=score.note, hue=score.hue)] if score else []
    widths = (62.0, 104.0, 16.0)

    def line(mark: Mark) -> str:
        low, high = sorted((mark.start, mark.value or 0))
        drawn = images.strip(101, 3.2, [(low, high, soft(color_of(mark), 0.9))], track=soft(color("ink-3"), 0.08))
        ink = "ink-3" if mark.hue == "chart-rest" else "ink"
        bar = desk.held.picture(drawn, 101, 3.2, f"{mark.name}: {mark.text}")
        return row((cell(widths[0], *_named(mark, ink=ink)), cell(widths[1], paragraph(bar)), cell(widths[2], _figure(mark.text, ink=ink))))

    if part.axes:
        yield paragraph(*(piece for band in part.axes for piece in (_spot(band), run(f"{band.name} {band.text}    ", 8, ink=f"{band.hue}-ink"))), after=4, keep=True)
    yield table(widths, [line(mark) for mark in ([*part.marks, *whole] if falls else [*whole, *part.marks])], pad=(0.4, 0.8))


def _grid(desk: Desk, part: Part) -> Iterator[str]:
    name, end = 40.0, 13.0
    step = (FULL - name - end) / max(1, len(part.axes))
    widths = [name, *([step] * len(part.axes)), end]
    top = [cell(name), *(cell(step, paragraph(run(axis.name, 6.5, ink="ink-3"), align="center")) for axis in part.axes), cell(end)]

    def line(mark: Mark) -> str:
        cells = [cell(step, paragraph(run(one.text, 8), align="center"), fill=soft(color_of(one), 0.36) if one.value else soft(color("ink-3"), 0.07)) for one in mark.parts]
        return row([cell(name, paragraph(run(mark.name, 8.5))), *cells, cell(end, _figure(mark.text, 9))])

    yield table(widths, [row(top, head=True), *(line(mark) for mark in part.marks)], gap=0.8, pad=(0.5, 0.2))


def _dials(desk: Desk, part: Part) -> Iterator[str]:
    size, across = 26.0, min(RINGS, len(part.marks))
    wide = FULL / across

    def one(mark: Mark) -> str:
        drawn = images.ring(size, mark.value or 0, color_of(mark), mark.text, desk.say.lang)
        lines = [
            paragraph(desk.held.picture(drawn, size, size, f"{mark.name}: {mark.text}"), align="center"),
            paragraph(run(mark.name, 9, bold=True), align="center"),
            paragraph(run(mark.note, 8, ink="ink-2"), align="center"),
        ]
        people = ", ".join(one.name for one in mark.parts)
        return cell(wide, *lines, *([paragraph(run(people, 7.5, ink="ink-3"), align="center")] if people else []), top=True)

    yield table([wide] * across, [row(_filled([one(mark) for mark in held], across, wide)) for held in batched(part.marks, across)])


def _filled(cells: list[str], across: int, wide: float) -> list[str]:
    return [*cells, *(cell(wide) for _ in range(across - len(cells)))]


def _columns(desk: Desk, part: Part) -> Iterator[str]:
    yield paragraph(*(piece for axis in part.axes for piece in (_spot(axis), run(f"{axis.name}    ", 8, ink="ink-2"))), after=3, keep=True)
    told = ", ".join(f"{day.name}: {day.text}" for day in part.marks if day.value)
    drawn = images.days(FULL, 36, part.marks, desk.say.lang)
    every = -(-len(part.marks) // MOST_LABELS)
    named = [part.marks[at : at + every] for at in range(0, len(part.marks), every)]
    step = FULL / len(part.marks)
    widths = [step * len(held) for held in named]
    chart = row([cell(FULL, paragraph(desk.held.picture(drawn, FULL, 36, told), keep=True), span=len(named))])
    labels = row([cell(wide, paragraph(run(held[0].name, 7, ink="ink-3"), align="center" if every == 1 else "")) for held, wide in zip(named, widths, strict=True)])
    yield table(widths, [chart, labels], pad=(0.3, 0))


def _holders(desk: Desk, part: Part) -> Iterator[str]:
    widths = (40.0, 126.0, 16.0)

    def line(ring: Mark) -> str:
        people = sorted(ring.parts, key=lambda one: -(one.value or 0))
        fill, step = color_of(ring), 1 / max(1, len(people))
        pieces = [(at * step, (at + 1) * step - step * 0.1, fill if one.value else soft(fill, 0.16)) for at, one in enumerate(people)]
        bar = desk.held.picture(images.strip(123, 3, pieces), 123, 3, f"{ring.name}: {ring.text}")
        names = ", ".join(one.name for one in people if one.value)
        return row((cell(widths[0], *_named(ring)), cell(widths[1], paragraph(bar), paragraph(run(names, 7.5, ink="ink-3"))), cell(widths[2], _figure(ring.text))))

    yield table(widths, [line(ring) for ring in part.marks], pad=(0.9, 0.8))


def _fixes(desk: Desk, part: Part) -> Iterator[str]:
    widths = (62.0, 86.0, 18.0, 16.0)

    def line(mark: Mark) -> Iterator[str]:
        drawn = images.strip(83, 2.6, [(0, mark.value or 0, color("green"))] if mark.value else [], track=soft(color_of(mark), 0.2))
        bar = desk.held.picture(drawn, 83, 2.6, f"{mark.name}: {mark.text}")
        sums = (cell(widths[2], paragraph(run(mark.text, 8, ink="ink-2"), align="right")), cell(widths[3], _figure(mark.note, 12)))
        yield row((cell(widths[0], *_named(mark, note="")), cell(widths[1], paragraph(bar, keep=True)), *sums))
        said = [paragraph(run(f"{one.name}  " if one.name else "", 8, bold=True), run(one.text, 8, ink="ink-2"), after=1) for one in mark.parts]
        if said:
            yield row([cell(FULL, *said, span=4)])

    yield table(widths, [made for mark in part.marks for made in line(mark)], pad=(0.7, 0.8))


def _tiles(desk: Desk, part: Part) -> Iterator[str]:
    across, wide = 3, FULL / 3

    def one(mark: Mark) -> str:
        figure = [run("   ", 9), run(mark.text, 9.5, bold=True)] if mark.text else []
        lines = [paragraph(_spot(mark), run(mark.name, 9, bold=True), *figure), *([paragraph(run(mark.note, 8, ink="ink-2"))] if mark.note else [])]
        return cell(wide, *lines, fill=soft(color_of(mark), WASH))

    rows: Sequence[str] = [row(_filled([one(mark) for mark in held], across, wide)) for held in batched(part.marks, across)]
    yield table([wide] * across, rows, gap=1.6, pad=(1.1, 1.8))


DRAW: Final[Mapping[Picture, Callable[[Desk, Part], Iterator[str]]]] = {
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
