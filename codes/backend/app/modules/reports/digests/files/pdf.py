"""A drawn report as a PDF on A4: the same parts as on the page, one under the other, and none cut by the end of a page."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import datetime
from typing import Final

from app.modules.reports.digests.files.pictures import DRAW, Room
from app.modules.reports.digests.model import Digest, Part, is_half
from app.modules.reports.draw.canvas import END, FULL, SIDE, TOP, Block, Canvas, Margins, drawn, joined, paper_of, placed
from app.modules.reports.draw.paint import color, soft
from app.support.say import Say

RING: Final = 42.0
SIDEWAYS: Final = 70.0
"""The width of what stands beside the lead: the steps to do next."""
BETWEEN: Final = 8.0
BESIDE: Final = frozenset({"next"})
TOGETHER: Final = 3
"""What stays under a title when the rest goes on over the page."""
UNDER: Final = ("people", "place", "facts")
"""The parts the lead holds: they need no title of their own."""


def write(digest: Digest, say: Say, made: datetime) -> bytes:
    total = 1
    kind = say(f"dig.{digest.name}")
    margins = Margins(f"{kind} · {digest.title}", digest.checked, say("app"), lambda page: say("dig.page", n=page, all=total))
    paper = paper_of(margins, f"{digest.title} · {kind}", say.lang)
    blocks = _filled(_blocks(Canvas(paper), digest, say))
    places = placed(blocks)
    total = places[-1][0]
    drawn(paper, blocks, places)
    return bytes(paper.output())


def _filled(groups: Iterator[list[Block]]) -> list[Block]:
    """The parts in their order. Where one goes on to a new page, a later one that still fits comes first."""
    rest, found = list(groups), list[Block]()
    while rest:
        page = placed([*found, *rest[0]])[len(found)][0]
        here = placed(found)[-1][0] if found else page
        fits = (group for group in rest if placed([*found, *group])[-1][0] == here)
        chosen = rest[0] if page == here else next(fits, rest[0])
        rest.remove(chosen)
        found += chosen
    return found


def _blocks(canvas: Canvas, digest: Digest, say: Say) -> Iterator[list[Block]]:
    parts = {part.key: part for part in digest.parts}
    full = Room(canvas, say, digest, SIDE, FULL)
    beside = next((part for key, part in parts.items() if key in BESIDE), None)
    first = [_lead(full, beside)]
    first.extend(joined([_space(4), *DRAW[parts[key].picture](full, parts[key])]) for key in UNDER if key in parts)
    yield [*first, *(_note(full, line) for line in digest.left)]
    yield from _parts(canvas, digest, say)


def _parts(canvas: Canvas, digest: Digest, say: Say) -> Iterator[list[Block]]:
    """The parts under each other; two that need half the width stand side by side."""
    rest = [part for part in digest.parts if part.key not in BESIDE and part.key not in UNDER]
    half = (FULL - BETWEEN) / 2
    while rest:
        part = rest.pop(0)
        if is_half(part) and rest and is_half(rest[0]):
            left = joined(_titled(Room(canvas, say, digest, SIDE, half), part))
            right = joined(_titled(Room(canvas, say, digest, SIDE + half + BETWEEN, half), rest.pop(0)))
            yield [_beside(left, right)]
        else:
            yield _titled(Room(canvas, say, digest, SIDE, FULL), part)


def _beside(left: Block, right: Block) -> Block:
    def draw(y: float) -> None:
        left.draw(y)
        right.draw(y)

    return Block(max(left.height, right.height), draw)


def _space(height: float) -> Block:
    return Block(height, lambda _: None)


def _titled(room: Room, part: Part) -> list[Block]:
    """A part under a thin line and its title. It stays on one page, unless it is longer than a page."""
    canvas = room.canvas
    says = canvas.lines(part.says, room.width, 8.4)

    def draw(y: float) -> None:
        canvas.line(room.x, y + 4.5, room.x + room.width, y + 4.5, color("line"))
        canvas.text(room.x, y + 7.6, room.width, part.title, 12, bold=True)
        canvas.written(room.x, y + 14, room.width, says, 8.4, ink="ink-2")

    title = Block(17 + room.tall(8.4, len(says)), draw)
    blocks = DRAW[part.picture](room, part)
    whole = joined([title, *blocks])
    if whole.height <= END - TOP:
        return [whole]
    return [joined([title, *blocks[:TOGETHER]]), *blocks[TOGETHER:]]


def _note(room: Room, text: str) -> Block:
    lines = room.canvas.lines(text, room.width, 7.6)

    def draw(y: float) -> None:
        room.canvas.written(room.x, y + 4, room.width, lines, 7.6, ink="ink-3")

    return Block(4 + room.tall(7.6, len(lines)), draw)


def _lead(room: Room, beside: Part | None) -> Block:
    """The answer at a glance: the marks as a ring, one sentence, and what to do next beside it."""
    canvas, digest = room.canvas, room.digest
    x = room.x + (RING + 8 if digest.score else 0)
    width = room.x + room.width - x - (SIDEWAYS + 7 if beside else 0)
    title, about = canvas.lines(digest.title, width, 13, bold=True), canvas.lines(digest.about, width, 8)
    says, more = canvas.lines(digest.says, width, 16), canvas.lines(digest.more, width, 9)
    told = 1 + room.tall(13, len(title)) + room.tall(8, len(about)) + 4 + room.tall(16, len(says)) + 2 + room.tall(9, len(more)) + 5
    side = _side(Room(canvas, room.say, digest, room.x + room.width - SIDEWAYS, SIDEWAYS), beside) if beside else _space(0)

    def draw(y: float) -> None:
        _score(room, y)
        side.draw(y)
        top = canvas.written(x, y + 1, width, title, 13, bold=True)
        top = canvas.written(x, top + 0.4, width, about, 8, ink="ink-3")
        top = canvas.written(x, top + 3.6, width, says, 16)
        top = canvas.written(x, top + 2, width, more, 9, ink="ink-2")
        canvas.text(x, top + 1, width, digest.checked, 8, ink="ink-3")

    return Block(max(told, side.height, RING + 4 if digest.score else 0), draw)


def _side(room: Room, part: Part) -> Block:
    canvas = room.canvas
    says = canvas.lines(part.says, room.width, 7.8)

    def draw(y: float) -> None:
        canvas.text(room.x, y + 1, room.width, part.title, 10.5, bold=True)
        canvas.written(room.x, y + 6.4, room.width, says, 7.8, ink="ink-2")

    return joined([Block(8 + room.tall(7.8, len(says)), draw), *DRAW[part.picture](room, part)])


def _score(room: Room, y: float) -> None:
    canvas, score = room.canvas, room.digest.score
    if not score:
        return
    fill = color(score.hue)
    canvas.ring(room.x, y + 1, RING, score.value or 0, fill)
    canvas.text(room.x, y + 13, RING, score.text, 27, align="C")
    canvas.text(room.x, y + 25.6, RING, room.say("dig.out", n=100), 8, ink="ink-3", align="C")
    wide = min(RING, canvas.wide(score.note, 9, bold=True) + 9)
    canvas.bar(room.x + (RING - wide) / 2, y + 37, wide, 7, soft(fill, 0.2))
    canvas.text(room.x + (RING - wide) / 2, y + 38.3, wide, score.note, 9, bold=True, ink=f"{score.hue}-ink", align="C")
