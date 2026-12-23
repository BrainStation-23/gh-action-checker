"""Every picture of a drawn report on paper. Each gives blocks: what may stand on the next page when this one is full."""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from functools import partial
from typing import Final

from app.enums import Picture
from app.modules.reports.digests.model import Digest, Mark, Part
from app.modules.reports.draw.canvas import LEADING, POINT, WHITE, Block, Canvas
from app.modules.reports.draw.paint import color, color_of, soft
from app.support.say import Say

WASH: Final = 0.13
GAP: Final = 3.0
NAMED: Final = 40
"""In a larger group a pill on the scale holds the face and the number."""
PILL: Final = 5.4
STAIR: Final = 56.0
"""The room for the name of a stair."""
HEADS: Final = (6.2, 5.8, 5.4, 5.0, 4.6)
"""The sizes a column's name may have: the largest one where no word of it is cut."""


@dataclass(frozen=True, slots=True)
class Room:
    """Where a part is drawn, and what every part needs for it."""

    canvas: Canvas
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

    def row(index: int) -> Block:
        held = cells[index : index + across]

        def draw(y: float) -> None:
            for place, (_, paint) in enumerate(held):
                paint(x + place * step, y)

        return Block(max(height for height, _ in held) + gap, draw)

    return [row(index) for index in range(0, len(cells), across)]


def steps(room: Room, part: Part) -> list[Block]:
    canvas, x, width = room.canvas, room.x, room.width

    def draw(place: int, y: float) -> None:
        mark = part.marks[place]
        fill = color_of(mark)
        canvas.bar(x, y, width, 13, soft(fill, WASH), radius=3)
        canvas.bar(x + 2.4, y + 2, 5.6, 5.6, soft(fill, 0.36))
        canvas.text(x + 2.4, y + 2.9, 5.6, room.say.digits(f"{place + 1}"), 8, bold=True, align="C")
        right = canvas.wide(mark.text, 12.5) + 2
        canvas.text(x + 10, y + 1.5, width - 13 - right, mark.name, 8.4, bold=True)
        canvas.text(x + 10, y + 5.4, width - 13 - right, mark.note, 6.8, ink="ink-2")
        canvas.text(x + width - 2.6 - right, y + 2.2, right, mark.text, 12.5, align="R")
        long, value = width - 17, mark.value or 0
        canvas.bar(x + 2.6, y + 10, long, 1.3, soft(color("ink-3"), 0.14))
        canvas.bar(x + 2.6, y + 10, long * mark.start, 1.3, soft(color("ink-3"), 0.4))
        canvas.bar(x + 2.6 + long * mark.start, y + 10, long * (value - mark.start), 1.3, fill)
        canvas.text(x + width - 14, y + 9.1, 11.4, room.say.number(value * 100), 7, ink="ink-2", align="R")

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
        name = min(34.0, room.canvas.wide(mark.name, 7)) + 1.6 if named else 0
        width = 0.6 + 4.2 + 1.2 + name + room.canvas.wide(mark.text, 7, bold=True) + 2.2
        back = place - 2.7 + width > room.width
        left = place + 2.7 - width if back else place - 2.7
        free = next((index for index, lane in enumerate(lanes) if all(left > end + 1.2 or left + width + 1.2 < start for start, end in lane)), len(lanes))
        if free == len(lanes):
            lanes.append([])
        lanes[free].append((left, left + width))
        found.append(Pill(mark, left, width, back, free))
    return found


def _pill(room: Room, pill: Pill, y: float) -> None:
    canvas, x, fill = room.canvas, room.x + pill.left, color_of(pill.mark)
    canvas.bar(x, y, pill.width, PILL, WHITE, edge=fill)
    figure = canvas.wide(pill.mark.text, 7, bold=True)
    canvas.face(x + pill.width - 4.8 if pill.back else x + 0.6, y + 0.6, 4.2, pill.mark.name, fill)
    start = x + (2 if pill.back else 6)
    canvas.text(start, y + 1.05, pill.width - 8.6 - figure, pill.mark.name if pill.width > figure + 10 else "", 7)
    canvas.text((x + pill.width - 6 if pill.back else x + pill.width - 2) - figure, y + 1.05, figure + 0.3, pill.mark.text, 7, bold=True)


STEPS: Final = ((0, "L"), (25, "L"), (50, "C"), (75, "R"), (100, "R"))
"""The numbers under the scale, and the side each is written on."""


def _bands(room: Room, axes: Sequence[Mark], top: float, high: float) -> None:
    canvas, end = room.canvas, 1.0
    for band in axes:
        start = band.value or 0
        left, wide = room.x + room.width * start, room.width * (end - start) - 0.7
        canvas.bar(left, top, wide, high, soft(color(band.hue), 0.15), radius=3)
        canvas.text(left + 2.4, top + 1.4, wide - 3, band.name, 7.4, bold=True, ink=f"{band.hue}-ink")
        canvas.text(left + 2.4, top + 4.9, wide - 3, band.text, 6.8, ink=f"{band.hue}-ink")
        end = start


def _average(room: Room, mean: Mark, y: float, high: float) -> None:
    """Its name over the bands, and a line through them."""
    canvas, said, middle = room.canvas, f"{mean.name} {mean.text}", room.width * (mean.value or 0)
    wide = canvas.wide(said, 7.2, bold=True) + 1
    canvas.text(room.x + min(room.width - wide, max(0, middle - wide / 2)), y, wide, said, 7.2, bold=True, align="C")
    canvas.line(room.x + middle, y + 4.2, room.x + middle, y + 4.4 + high, color("ink-3"), dash=0.9)


def scale(room: Room, part: Part) -> list[Block]:
    """The bands from 0 to 100, everybody at their marks, and a line at the average."""
    canvas, x, width = room.canvas, room.x, room.width
    pills = _pills(room, part.marks)
    high = 11 + (max((pill.lane for pill in pills), default=0) + 1) * (PILL + 1) + 1
    mean = room.digest.score if len(part.marks) > 1 else None

    def draw(y: float) -> None:
        top = y + (4.4 if mean else 0)
        _bands(room, part.axes, top, high)
        if mean:
            _average(room, mean, y, high)
        for pill in pills:
            _pill(room, pill, top + high - 1 - (pill.lane + 1) * (PILL + 1) + 0.6)
        for value, side in STEPS:
            canvas.text(x + width * value / 100 - 10 * value / 100, top + high + 1, 10, room.say.digits(f"{value}"), 7, ink="ink-3", align=side)

    return [Block(high + (4.4 if mean else 0) + 6, draw)]


def facts(room: Room, part: Part) -> list[Block]:
    across = len(part.marks)
    wide = (room.width - GAP * (across - 1)) / across

    def cell(mark: Mark) -> tuple[float, Callable[[float, float], None]]:
        fill = color_of(mark)

        def draw(x: float, y: float) -> None:
            room.canvas.bar(x, y, wide, 20, soft(fill, WASH), radius=3.4)
            room.canvas.text(x + 3.4, y + 2.2, wide - 6, mark.name, 7.6, ink="ink-2")
            room.canvas.text(x + 3.4, y + 6.4, wide - 6, mark.text, 17)
            room.canvas.text(x + 3.4, y + 15, wide - 6, mark.note, 7, ink="ink-2")

        return 20, draw

    return _grid_of([cell(mark) for mark in part.marks], across, wide + GAP, room.x, 0)


def _stair(room: Room, mark: Mark, thick: float, y: float) -> None:
    canvas, x, width, quiet = room.canvas, room.x, room.width, "ink-3" if mark.hue == "chart-rest" else "ink"
    name, track = STAIR, width - STAIR - 15
    fill = color_of(mark)
    low, high = sorted((mark.start, mark.value or 0))
    canvas.bar(x, y + 2.2, 2.6, 2.6, fill)
    canvas.text(x + 4.4, y + (0.6 if mark.note else 1.9), name - 6, mark.name, 8.2, bold=True, ink=quiet)
    canvas.text(x + 4.4, y + 4, name - 6, mark.note, 6.6, ink="ink-3")
    canvas.bar(x + name, y + 3.6 - thick / 2, track, thick, soft(color("ink-3"), 0.08))
    canvas.bar(x + name + track * low, y + 3.6 - thick / 2, max(track * (high - low), 1.2), thick, soft(fill, 0.9))
    canvas.text(x + width - 14, y + 1.7, 14, mark.text, 8.8, bold=True, ink=quiet, align="R")


def stairs(room: Room, part: Part) -> list[Block]:
    """Each item goes on where the one before it stopped, down from 100 or up to it."""
    score = room.digest.score
    falls = (part.marks[0].value or 0) < part.marks[0].start
    canvas, left, track = room.canvas, room.x + STAIR, room.width - STAIR - 15
    whole = Mark("whole", score.name, score.text, score.value, note=score.note, hue=score.hue) if score else None

    def bands(y: float) -> None:
        for band in part.axes:
            middle = left + track * (band.value or 0)
            said = f"{band.name} {band.text}"
            wide = canvas.wide(said, 7, bold=True) + 0.6
            canvas.line(middle, y, middle, y + high, color(band.hue), dash=0.9)
            canvas.text(min(middle + 1.2, left + track + 14 - wide), y - 0.4, wide, said, 7, bold=True, ink=f"{band.hue}-ink")

    def draw(mark: Mark, y: float) -> None:
        _stair(room, mark, 3.6 if mark is whole else 2.9, y)

    marks = [*([whole] if whole and not falls else []), *part.marks, *([whole] if whole and falls else [])]
    high = 4 + 7.4 * len(marks)
    rows = _rows(room, 7.4, marks, draw)
    return [Block(4, bands), *rows] if part.axes else rows


def grid(room: Room, part: Part) -> list[Block]:
    """People against items: the warmer a cell, the more of the item is lost."""
    canvas, x, name, end = room.canvas, room.x, 40.0, 13.0
    step = (room.width - name - end) / max(1, len(part.axes))
    words = [word for axis in part.axes for word in axis.name.split()]
    size = next((size for size in HEADS if all(canvas.wide(word, size) < step - 0.6 for word in words)), HEADS[-1])
    heads = [canvas.lines(axis.name, step - 0.4, size, most=4) for axis in part.axes]
    high = room.tall(size, max(map(len, heads), default=1)) + 1.4

    def top(y: float) -> None:
        for index, lines in enumerate(heads):
            canvas.written(x + name + index * step, y + high - 1.4 - room.tall(size, len(lines)), step - 0.4, lines, size, ink="ink-3", align="C")

    def row(mark: Mark, y: float) -> None:
        canvas.face(x, y + 0.6, 4.4, mark.name, color("grey"))
        canvas.text(x + 6, y + 1, name - 7, mark.name, 7.8)
        for index, cell in enumerate(mark.parts):
            fill = soft(color_of(cell), 0.36) if cell.value else soft(color("ink-3"), 0.07)
            canvas.bar(x + name + index * step + 0.5, y + 0.4, step - 1, 4.9, fill, radius=1.4)
            canvas.text(x + name + index * step + 0.5, y + 1.15, step - 1, cell.text, 7, align="C")
        canvas.text(x + room.width - end, y + 1, end, mark.text, 8, bold=True, align="R")

    head = Block(high, top)
    return [head, *(Block(5.7, partial(row, mark), head) for mark in part.marks)]


def dials(room: Room, part: Part) -> list[Block]:
    across = min(len(part.marks), 4 if room.width > 120 else 3)
    step = room.width / across
    size = min(23.0, step - 6)

    def cell(mark: Mark) -> tuple[float, Callable[[float, float], None]]:
        canvas, wide = room.canvas, step - 4
        name = canvas.lines(mark.name, wide, 8.2, bold=True, most=3)
        note = canvas.lines(mark.note, wide, 7, most=2)
        people = canvas.lines(", ".join(one.name for one in mark.parts), wide, 6.4, most=5)

        def draw(x: float, y: float) -> None:
            canvas.ring(x + (step - size) / 2, y, size, mark.value or 0, color_of(mark))
            canvas.text(x + (step - size) / 2, y + size / 2 - 2.7, size, mark.text, 11, bold=True, align="C")
            y = canvas.written(x + 2, y + size + 0.4, wide, name, 8.2, bold=True, align="C")
            y = canvas.written(x + 2, y, wide, note, 7, ink="ink-2", align="C")
            canvas.written(x + 2, y + 0.4, wide, people, 6.4, ink="ink-3", align="C")

        return size + 1 + room.tall(8.2, len(name)) + room.tall(7, len(note)) + room.tall(6.4, len(people)), draw

    return _grid_of([cell(mark) for mark in part.marks], across, step, room.x, 2)


def _legend(room: Room, axes: Sequence[Mark]) -> list[Block]:
    """The colours of a chart by name, as many on a line as there is room for."""
    lines: list[list[tuple[Mark, float]]] = [[]]
    offset = 0.0
    for axis in axes:
        wide = min(room.width - 4, room.canvas.wide(axis.name, 7) + 0.6)
        if offset and offset + wide + 3.4 > room.width:
            lines.append([])
            offset = 0.0
        lines[-1].append((axis, wide))
        offset += wide + 8.4

    def draw(line: Sequence[tuple[Mark, float]], y: float) -> None:
        x = room.x
        for axis, wide in line:
            room.canvas.bar(x, y + 0.7, 2.1, 2.1, color(axis.hue))
            room.canvas.text(x + 3.4, y, wide, axis.name, 7, ink="ink-2")
            x += wide + 8.4

    return _rows(room, 4.6, lines, draw)


def columns(room: Room, part: Part) -> list[Block]:
    """Work over the days, each day cut into the colours of the legend."""
    canvas, tall = room.canvas, 27.0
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
                canvas.bar(left, top, wide, high - 0.35, soft(color(piece.hue), 0.88), radius=1.3)
            if day.value:
                canvas.text(left - 4, top - 4, wide + 8, day.text, 6.8, ink="ink-2", align="C")
            if place % every == 0:
                canvas.text(left - 5, floor + 0.8, wide + 10, day.name, 6.4, ink="ink-3", align="C")

    return [*_legend(room, part.axes), Block(tall + 10, draw)]


def holders(room: Room, part: Part) -> list[Block]:
    """A tool on each line: a piece for each person, filled for those who have it, and their names."""
    canvas, x, name, end = room.canvas, room.x, 34.0 if room.width > 120 else 24.0, 15.0
    track = room.width - name - end

    def row(ring: Mark) -> Block:
        people = sorted(ring.parts, key=lambda one: -(one.value or 0))
        held = canvas.lines(", ".join(one.name for one in people if one.value), track, 6.4)
        step = track / max(1, len(people))

        def draw(y: float) -> None:
            canvas.bar(x, y + 0.9, 2.6, 2.6, color_of(ring))
            canvas.text(x + 4.4, y + 0.3, name - 5, ring.name, 8.2, bold=True)
            for index, one in enumerate(people):
                canvas.bar(x + name + index * step, y + 0.8, step - min(0.8, step * 0.2), 2.9, color_of(ring) if one.value else soft(color_of(ring), 0.14))
            canvas.text(x + room.width - end, y + 0.3, end, ring.text, 8.2, bold=True, align="R")
            canvas.written(x + name, y + 4.4, track, held, 6.4, ink="ink-3")

        return Block(6 + room.tall(6.4, len(held)), draw)

    return [row(ring) for ring in part.marks]


def fixes(room: Room, part: Part) -> list[Block]:
    """What to win back, two side by side: how much is there, what it gives, and what the check misses."""
    wide = (room.width - 8) / 2

    def cell(mark: Mark) -> tuple[float, Callable[[float, float], None]]:
        canvas, fill = room.canvas, color_of(mark)
        said = [(canvas.lines(one.name, wide, 7, bold=True, most=2), canvas.lines(one.text, wide, 6.9, most=4)) for one in mark.parts]

        def draw(x: float, y: float) -> None:
            canvas.bar(x, y + 1.6, 2.6, 2.6, fill)
            canvas.text(x + 4.4, y + 0.8, wide - 22, mark.name, 8.8, bold=True)
            canvas.text(x + wide - 16, y, 16, mark.note, 12.5, align="R")
            canvas.bar(x, y + 7, wide - 16, 1.6, soft(fill, 0.2))
            canvas.bar(x, y + 7, (wide - 16) * (mark.value or 0), 1.6, color("green"))
            canvas.text(x + wide - 15, y + 5.9, 15, mark.text, 7, ink="ink-2", align="R")
            y += 10.4
            for name, text in said:
                y = canvas.written(x, y, wide, name, 7, bold=True)
                y = canvas.written(x, y, wide, text, 6.9, ink="ink-2") + 0.7

        return 10.4 + sum(room.tall(7, len(name)) + room.tall(6.9, len(text)) + 0.7 for name, text in said), draw

    return _grid_of([cell(mark) for mark in part.marks], 2, wide + 8, room.x, 3.4)


def tiles(room: Room, part: Part) -> list[Block]:
    across = 3 if room.width > 120 else 1
    canvas, wide = room.canvas, (room.width - 2 * (across - 1)) / across
    rights = [canvas.wide(mark.text, 8.8, bold=True) + 1 if mark.text else 0 for mark in part.marks]
    names = [canvas.lines(mark.name, wide - 11 - right, 8, bold=True, most=2) for mark, right in zip(part.marks, rights, strict=True)]
    high = max(2.6 + room.tall(8, len(name)) + (room.tall(6.8) if mark.note else 0) for mark, name in zip(part.marks, names, strict=True))

    def cell(index: int) -> tuple[float, Callable[[float, float], None]]:
        mark, right, name = part.marks[index], rights[index], names[index]

        def draw(x: float, y: float) -> None:
            fill = color_of(mark)
            canvas.bar(x, y, wide, high, soft(fill, WASH), radius=2.8)
            canvas.bar(x + 2.8, y + high / 2 - 1.3, 2.6, 2.6, fill)
            top = y + high / 2 - (room.tall(8, len(name)) + (room.tall(6.8) if mark.note else 0)) / 2
            top = canvas.written(x + 7.4, top, wide - 11 - right, name, 8, bold=True)
            canvas.text(x + 7.4, top, wide - 11 - right, mark.note, 6.8, ink="ink-2")
            canvas.text(x + wide - 2.8 - right, y + high / 2 - 2.1, right, mark.text, 8.8, bold=True, align="R")

        return high, draw

    return _grid_of([cell(index) for index in range(len(part.marks))], across, wide + 2, room.x, 2)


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
