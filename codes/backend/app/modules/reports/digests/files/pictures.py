"""Every picture of a drawn report on paper. Each gives blocks: what may stand on the next page when this one is full."""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from functools import partial
from typing import Final

from app.enums import Picture
from app.modules.reports.digests.files.canvas import LEADING, POINT, WHITE, Block, Canvas
from app.modules.reports.digests.files.paint import color, color_of, soft
from app.modules.reports.digests.model import Digest, Mark, Part
from app.modules.reports.digests.say import Say

WASH: Final = 0.13
GAP: Final = 3.0
NAMED: Final = 40
"""In a larger group a pill on the scale holds the face and the number."""
PILL: Final = 5.4
STAIR: Final = 56.0
"""The room for the name of a stair."""
HEADS: Final = (6.2, 5.8, 5.4, 5.0, 4.6)
"""The sizes a column's name may have: the largest one where no word of it is cut."""
HALVES: Final = frozenset({Picture.DIALS, Picture.COLUMNS, Picture.TILES, Picture.HOLDERS})
FEW: Final = 14


@dataclass(frozen=True, slots=True)
class Room:
    """Where a part is drawn, and what every part needs for it."""

    on: Canvas
    say: Say
    digest: Digest
    x: float
    width: float

    def tall(self, size: float, lines: int = 1) -> float:
        return size * POINT * LEADING * lines


def _rows[T](room: Room, height: float, marks: Sequence[T], draw: Callable[[T, float], None]) -> list[Block]:
    return [Block(height, partial(draw, mark)) for mark in marks]


def _grid_of(cells: Sequence[tuple[float, Callable[[float, float], None]]], across: int, step: float, x: float, gap: float) -> list[Block]:
    """Cells side by side, each row as high as its highest one."""

    def row(at: int) -> Block:
        held = cells[at : at + across]

        def draw(y: float) -> None:
            for place, (_, paint) in enumerate(held):
                paint(x + place * step, y)

        return Block(max(height for height, _ in held) + gap, draw)

    return [row(at) for at in range(0, len(cells), across)]


def steps(room: Room, part: Part) -> list[Block]:
    on, x, width = room.on, room.x, room.width

    def draw(place: int, y: float) -> None:
        mark = part.marks[place]
        fill = color_of(mark)
        on.bar(x, y, width, 13, soft(fill, WASH), radius=3)
        on.bar(x + 2.4, y + 2, 5.6, 5.6, soft(fill, 0.36))
        on.text(x + 2.4, y + 2.9, 5.6, room.say.digits(f"{place + 1}"), 8, bold=True, align="C")
        right = on.wide(mark.text, 12.5) + 2
        on.text(x + 10, y + 1.5, width - 13 - right, mark.name, 8.4, bold=True)
        on.text(x + 10, y + 5.4, width - 13 - right, mark.note, 6.8, ink="ink-2")
        on.text(x + width - 2.6 - right, y + 2.2, right, mark.text, 12.5, align="R")
        long, value = width - 17, mark.value or 0
        on.bar(x + 2.6, y + 10, long, 1.3, soft(color("ink-3"), 0.14))
        on.bar(x + 2.6, y + 10, long * mark.start, 1.3, soft(color("ink-3"), 0.4))
        on.bar(x + 2.6 + long * mark.start, y + 10, long * (value - mark.start), 1.3, fill)
        on.text(x + width - 14, y + 9.1, 11.4, room.say.number(value * 100), 7, ink="ink-2", align="R")

    return [Block(13 + 1.8, partial(draw, place)) for place in range(len(part.marks))]


@dataclass(frozen=True, slots=True)
class Pill:
    mark: Mark
    left: float
    width: float
    back: bool
    lane: int


def _pills(room: Room, marks: Sequence[Mark]) -> list[Pill]:
    """Each person at their marks, in the lowest lane where they cover nobody."""
    named = len(marks) <= NAMED
    lanes: list[list[tuple[float, float]]] = []
    found = []
    for mark in sorted(marks, key=lambda one: one.value or 0):
        place = room.width * (mark.value or 0)
        name = min(34.0, room.on.wide(mark.name, 7)) + 1.6 if named else 0
        width = 0.6 + 4.2 + 1.2 + name + room.on.wide(mark.text, 7, bold=True) + 2.2
        back = place - 2.7 + width > room.width
        left = place + 2.7 - width if back else place - 2.7
        free = next((at for at, lane in enumerate(lanes) if all(left > end + 1.2 or left + width + 1.2 < start for start, end in lane)), len(lanes))
        if free == len(lanes):
            lanes.append([])
        lanes[free].append((left, left + width))
        found.append(Pill(mark, left, width, back, free))
    return found


def _pill(room: Room, pill: Pill, y: float) -> None:
    on, x, fill = room.on, room.x + pill.left, color_of(pill.mark)
    on.bar(x, y, pill.width, PILL, WHITE, edge=fill)
    figure = on.wide(pill.mark.text, 7, bold=True)
    on.face(x + pill.width - 4.8 if pill.back else x + 0.6, y + 0.6, 4.2, pill.mark.name, fill)
    start = x + (2 if pill.back else 6)
    on.text(start, y + 1.05, pill.width - 8.6 - figure, pill.mark.name if pill.width > figure + 10 else "", 7)
    on.text((x + pill.width - 6 if pill.back else x + pill.width - 2) - figure, y + 1.05, figure + 0.3, pill.mark.text, 7, bold=True)


def scale(room: Room, part: Part) -> list[Block]:
    """The bands from 0 to 100, everybody at their marks, and a line at the average."""
    on, x, width = room.on, room.x, room.width
    pills = _pills(room, part.marks)
    high = 11 + (max((pill.lane for pill in pills), default=0) + 1) * (PILL + 1) + 1
    mean = room.digest.score if len(part.marks) > 1 else None

    def draw(y: float) -> None:
        if mean:
            said = f"{mean.name} {mean.text}"
            wide = on.wide(said, 7.2, bold=True) + 1
            on.text(x + min(width - wide, max(0, width * (mean.value or 0) - wide / 2)), y, wide, said, 7.2, bold=True, align="C")
        top = y + (4.4 if mean else 0)
        end = 1.0
        for band in part.axes:
            left, wide = x + width * (band.value or 0), width * (end - (band.value or 0)) - 0.7
            on.bar(left, top, wide, high, soft(color(band.hue), 0.15), radius=3)
            on.text(left + 2.4, top + 1.4, wide - 3, band.name, 7.4, bold=True, ink=f"{band.hue}-ink")
            on.text(left + 2.4, top + 4.9, wide - 3, band.text, 6.8, ink=f"{band.hue}-ink")
            end = band.value or 0
        if mean:
            on.line(x + width * (mean.value or 0), top - 0.2, x + width * (mean.value or 0), top + high, color("ink-3"), dash=0.9)
        for pill in pills:
            _pill(room, pill, top + high - 1 - (pill.lane + 1) * (PILL + 1) + 0.6)
        for value in (0, 25, 50, 75, 100):
            on.text(x + width * value / 100 - 10 * value / 100, top + high + 1, 10, room.say.digits(f"{value}"), 7, ink="ink-3", align="L" if value < 50 else "C" if value == 50 else "R")

    return [Block(high + (4.4 if mean else 0) + 6, draw)]


def facts(room: Room, part: Part) -> list[Block]:
    across = len(part.marks)
    wide = (room.width - GAP * (across - 1)) / across

    def cell(mark: Mark) -> tuple[float, Callable[[float, float], None]]:
        fill = color_of(mark)

        def draw(x: float, y: float) -> None:
            room.on.bar(x, y, wide, 20, soft(fill, WASH), radius=3.4)
            room.on.text(x + 3.4, y + 2.2, wide - 6, mark.name, 7.6, ink="ink-2")
            room.on.text(x + 3.4, y + 6.4, wide - 6, mark.text, 17)
            room.on.text(x + 3.4, y + 15, wide - 6, mark.note, 7, ink="ink-2")

        return 20, draw

    return _grid_of([cell(mark) for mark in part.marks], across, wide + GAP, room.x, 0)


def _stair(room: Room, mark: Mark, thick: float, y: float) -> None:
    on, x, width, quiet = room.on, room.x, room.width, "ink-3" if mark.hue == "chart-rest" else "ink"
    name, track = STAIR, width - STAIR - 15
    fill = color_of(mark)
    low, high = sorted((mark.start, mark.value or 0))
    on.bar(x, y + 2.2, 2.6, 2.6, fill)
    on.text(x + 4.4, y + (0.6 if mark.note else 1.9), name - 6, mark.name, 8.2, bold=True, ink=quiet)
    on.text(x + 4.4, y + 4, name - 6, mark.note, 6.6, ink="ink-3")
    on.bar(x + name, y + 3.6 - thick / 2, track, thick, soft(color("ink-3"), 0.08))
    on.bar(x + name + track * low, y + 3.6 - thick / 2, max(track * (high - low), 1.2), thick, soft(fill, 0.9))
    on.text(x + width - 14, y + 1.7, 14, mark.text, 8.8, bold=True, ink=quiet, align="R")


def stairs(room: Room, part: Part) -> list[Block]:
    """Each item goes on where the one before it stopped, down from 100 or up to it."""
    score = room.digest.score
    falls = (part.marks[0].value or 0) < part.marks[0].start
    on, left, track = room.on, room.x + STAIR, room.width - STAIR - 15
    whole = Mark("whole", score.name, score.text, score.value, note=score.note, hue=score.hue) if score else None

    def bands(y: float) -> None:
        for band in part.axes:
            at = left + track * (band.value or 0)
            said = f"{band.name} {band.text}"
            wide = on.wide(said, 7, bold=True) + 0.6
            on.line(at, y, at, y + high, color(band.hue), dash=0.9)
            on.text(min(at + 1.2, left + track + 14 - wide), y - 0.4, wide, said, 7, bold=True, ink=f"{band.hue}-ink")

    def draw(mark: Mark, y: float) -> None:
        _stair(room, mark, 3.6 if mark is whole else 2.9, y)

    marks = [*([whole] if whole and not falls else []), *part.marks, *([whole] if whole and falls else [])]
    high = 4 + 7.4 * len(marks)
    rows = _rows(room, 7.4, marks, draw)
    return [Block(4, bands), *rows] if part.axes else rows


def grid(room: Room, part: Part) -> list[Block]:
    """People against items: the warmer a cell, the more of the item is lost."""
    on, x, name, end = room.on, room.x, 40.0, 13.0
    step = (room.width - name - end) / max(1, len(part.axes))
    words = [word for axis in part.axes for word in axis.name.split()]
    size = next((size for size in HEADS if all(on.wide(word, size) < step - 0.6 for word in words)), HEADS[-1])
    heads = [on.lines(axis.name, step - 0.4, size, most=4) for axis in part.axes]
    high = room.tall(size, max(map(len, heads), default=1)) + 1.4

    def top(y: float) -> None:
        for at, lines in enumerate(heads):
            on.written(x + name + at * step, y + high - 1.4 - room.tall(size, len(lines)), step - 0.4, lines, size, ink="ink-3", align="C")

    def row(mark: Mark, y: float) -> None:
        on.face(x, y + 0.6, 4.4, mark.name, color("grey"))
        on.text(x + 6, y + 1, name - 7, mark.name, 7.8)
        for at, cell in enumerate(mark.parts):
            fill = soft(color_of(cell), 0.36) if cell.value else soft(color("ink-3"), 0.07)
            on.bar(x + name + at * step + 0.5, y + 0.4, step - 1, 4.9, fill, radius=1.4)
            on.text(x + name + at * step + 0.5, y + 1.15, step - 1, cell.text, 7, align="C")
        on.text(x + room.width - end, y + 1, end, mark.text, 8, bold=True, align="R")

    head = Block(high, top)
    return [head, *(Block(5.7, partial(row, mark), head) for mark in part.marks)]


def dials(room: Room, part: Part) -> list[Block]:
    across = min(len(part.marks), 4 if room.width > 120 else 3)
    step = room.width / across
    size = min(23.0, step - 6)

    def cell(mark: Mark) -> tuple[float, Callable[[float, float], None]]:
        on, wide = room.on, step - 4
        name = on.lines(mark.name, wide, 8.2, bold=True, most=3)
        note = on.lines(mark.note, wide, 7, most=2)
        people = on.lines(", ".join(one.name for one in mark.parts), wide, 6.4, most=5)

        def draw(x: float, y: float) -> None:
            on.ring(x + (step - size) / 2, y, size, mark.value or 0, color_of(mark))
            on.text(x + (step - size) / 2, y + size / 2 - 2.7, size, mark.text, 11, bold=True, align="C")
            y = on.written(x + 2, y + size + 0.4, wide, name, 8.2, bold=True, align="C")
            y = on.written(x + 2, y, wide, note, 7, ink="ink-2", align="C")
            on.written(x + 2, y + 0.4, wide, people, 6.4, ink="ink-3", align="C")

        return size + 1 + room.tall(8.2, len(name)) + room.tall(7, len(note)) + room.tall(6.4, len(people)), draw

    return _grid_of([cell(mark) for mark in part.marks], across, step, room.x, 2)


def _legend(room: Room, axes: Sequence[Mark]) -> list[Block]:
    """The colours of a chart by name, as many on a line as there is room for."""
    lines: list[list[tuple[Mark, float]]] = [[]]
    at = 0.0
    for axis in axes:
        wide = min(room.width - 4, room.on.wide(axis.name, 7) + 0.6)
        if at and at + wide + 3.4 > room.width:
            lines.append([])
            at = 0.0
        lines[-1].append((axis, wide))
        at += wide + 8.4

    def draw(line: Sequence[tuple[Mark, float]], y: float) -> None:
        x = room.x
        for axis, wide in line:
            room.on.bar(x, y + 0.7, 2.1, 2.1, color(axis.hue))
            room.on.text(x + 3.4, y, wide, axis.name, 7, ink="ink-2")
            x += wide + 8.4

    return _rows(room, 4.6, lines, draw)


def columns(room: Room, part: Part) -> list[Block]:
    """Work over the days, each day cut into the colours of the legend."""
    on, tall = room.on, 27.0
    most = max((day.value or 0 for day in part.marks), default=0) or 1
    step = room.width / max(1, len(part.marks))
    wide = min(11.0, step * 0.8)
    every = max(1, round(10.5 / step + 0.49)) if step < 10.5 else 1

    def draw(y: float) -> None:
        floor = y + 5 + tall
        for place, day in enumerate(part.marks):
            left = room.x + place * step + (step - wide) / 2
            top = floor
            for piece in day.parts:
                high = max(0.9, tall * (piece.value or 0) / most)
                top -= high
                on.bar(left, top, wide, high - 0.35, soft(color(piece.hue), 0.88), radius=1.3)
            if day.value:
                on.text(left - 4, top - 4, wide + 8, day.text, 6.8, ink="ink-2", align="C")
            if place % every == 0:
                on.text(left - 5, floor + 0.8, wide + 10, day.name, 6.4, ink="ink-3", align="C")

    return [*_legend(room, part.axes), Block(tall + 10, draw)]


def holders(room: Room, part: Part) -> list[Block]:
    """A tool on each line: a piece for each person, filled for those who have it, and their names."""
    on, x, name, end = room.on, room.x, 34.0 if room.width > 120 else 24.0, 15.0
    track = room.width - name - end

    def row(ring: Mark) -> Block:
        people = sorted(ring.parts, key=lambda one: -(one.value or 0))
        held = on.lines(", ".join(one.name for one in people if one.value), track, 6.4)
        step = track / max(1, len(people))

        def draw(y: float) -> None:
            on.bar(x, y + 0.9, 2.6, 2.6, color_of(ring))
            on.text(x + 4.4, y + 0.3, name - 5, ring.name, 8.2, bold=True)
            for at, one in enumerate(people):
                on.bar(x + name + at * step, y + 0.8, step - min(0.8, step * 0.2), 2.9, color_of(ring) if one.value else soft(color_of(ring), 0.14))
            on.text(x + room.width - end, y + 0.3, end, ring.text, 8.2, bold=True, align="R")
            on.written(x + name, y + 4.4, track, held, 6.4, ink="ink-3")

        return Block(6 + room.tall(6.4, len(held)), draw)

    return [row(ring) for ring in part.marks]


def fixes(room: Room, part: Part) -> list[Block]:
    """What to win back, two side by side: how much is there, what it gives, and what the check misses."""
    wide = (room.width - 8) / 2

    def cell(mark: Mark) -> tuple[float, Callable[[float, float], None]]:
        on, fill = room.on, color_of(mark)
        said = [(on.lines(one.name, wide, 7, bold=True, most=2), on.lines(one.text, wide, 6.9, most=4)) for one in mark.parts]

        def draw(x: float, y: float) -> None:
            on.bar(x, y + 1.6, 2.6, 2.6, fill)
            on.text(x + 4.4, y + 0.8, wide - 22, mark.name, 8.8, bold=True)
            on.text(x + wide - 16, y, 16, mark.note, 12.5, align="R")
            on.bar(x, y + 7, wide - 16, 1.6, soft(fill, 0.2))
            on.bar(x, y + 7, (wide - 16) * (mark.value or 0), 1.6, color("green"))
            on.text(x + wide - 15, y + 5.9, 15, mark.text, 7, ink="ink-2", align="R")
            y += 10.4
            for name, text in said:
                y = on.written(x, y, wide, name, 7, bold=True)
                y = on.written(x, y, wide, text, 6.9, ink="ink-2") + 0.7

        return 10.4 + sum(room.tall(7, len(name)) + room.tall(6.9, len(text)) + 0.7 for name, text in said), draw

    return _grid_of([cell(mark) for mark in part.marks], 2, wide + 8, room.x, 3.4)


def tiles(room: Room, part: Part) -> list[Block]:
    across = 3 if room.width > 120 else 1
    on, wide = room.on, (room.width - 2 * (across - 1)) / across
    rights = [on.wide(mark.text, 8.8, bold=True) + 1 if mark.text else 0 for mark in part.marks]
    names = [on.lines(mark.name, wide - 11 - right, 8, bold=True, most=2) for mark, right in zip(part.marks, rights, strict=True)]
    high = max(2.6 + room.tall(8, len(name)) + (room.tall(6.8) if mark.note else 0) for mark, name in zip(part.marks, names, strict=True))

    def cell(at: int) -> tuple[float, Callable[[float, float], None]]:
        mark, right, name = part.marks[at], rights[at], names[at]

        def draw(x: float, y: float) -> None:
            fill = color_of(mark)
            on.bar(x, y, wide, high, soft(fill, WASH), radius=2.8)
            on.bar(x + 2.8, y + high / 2 - 1.3, 2.6, 2.6, fill)
            top = y + high / 2 - (room.tall(8, len(name)) + (room.tall(6.8) if mark.note else 0)) / 2
            top = on.written(x + 7.4, top, wide - 11 - right, name, 8, bold=True)
            on.text(x + 7.4, top, wide - 11 - right, mark.note, 6.8, ink="ink-2")
            on.text(x + wide - 2.8 - right, y + high / 2 - 2.1, right, mark.text, 8.8, bold=True, align="R")

        return high, draw

    return _grid_of([cell(at) for at in range(len(part.marks))], across, wide + 2, room.x, 2)


DRAW: Final[Mapping[Picture, Callable[[Room, Part], list[Block]]]] = {
    Picture.SCALE: scale,
    Picture.STEPS: steps,
    Picture.FACTS: facts,
    Picture.STAIRS: stairs,
    Picture.GRID: grid,
    Picture.DIALS: dials,
    Picture.COLUMNS: columns,
    Picture.HOLDERS: holders,
    Picture.FIXES: fixes,
    Picture.TILES: tiles,
}


def is_half(part: Part) -> bool:
    return part.picture in HALVES and (part.picture is not Picture.COLUMNS or len(part.marks) <= FEW)
