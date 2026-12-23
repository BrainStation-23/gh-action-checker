"""Small pictures for a file that cannot draw: a ring, a strip, a chart of days. Words stay words in the file itself, so a
picture holds a number at most."""

from __future__ import annotations

import io
from collections.abc import Sequence
from functools import cache
from math import cos, radians, sin
from typing import Any, Final

from app.enums import Lang
from app.modules.reports.digests.files.canvas import OPEN, TURN
from app.modules.reports.digests.files.paint import Color, color, soft
from app.modules.reports.digests.model import Mark
from app.modules.reports.files.pdf import FONTS

DOTS: Final = 9
"""Dots for a millimetre, of a picture that is drawn at three times its size and made small again: soft edges."""
FINE: Final = 3
WHITE: Final[Color] = (255, 255, 255)
FACE: Final = {Lang.EN: "latin", Lang.BN: "bangla"}
type Piece = tuple[float, float, Color]
"""From, to, and its colour, along a strip from 0 to 1."""


class Sketch:
    def __init__(self, width: float, height: float) -> None:
        from PIL import Image, ImageDraw

        self._size = round(width * DOTS), round(height * DOTS)
        self._image = Image.new("RGB", (self._size[0] * FINE, self._size[1] * FINE), WHITE)
        self.pen: Any = ImageDraw.Draw(self._image)

    def bar(self, x: float, y: float, width: float, height: float, fill: Color, radius: float = 9) -> None:
        if width <= 0:
            return
        box = [round(part * DOTS * FINE) for part in (x, y, x + width, y + height)]
        self.pen.rounded_rectangle((box[0], box[1], max(box[0], box[2] - 1), max(box[1], box[3] - 1)), min(radius, width / 2, height / 2) * DOTS * FINE, fill)

    def number(self, x: float, y: float, text: str, high: float, lang: Lang, ink: str = "ink") -> None:
        """In the middle of a place, as high as it says."""
        self.pen.text((x * DOTS * FINE, y * DOTS * FINE), text, color(ink), _face(lang, round(high * DOTS * FINE)), anchor="mm")

    def png(self) -> bytes:
        from PIL import Image

        out = io.BytesIO()
        small = self._image.resize(self._size, Image.Resampling.LANCZOS)
        small.quantize(96).save(out, "PNG", optimize=True)
        return out.getvalue()


@cache
def _face(lang: Lang, size: int) -> Any:
    from PIL import ImageFont

    return ImageFont.truetype(str(FONTS / f"{FACE[lang]}-400.ttf"), size, layout_engine=ImageFont.Layout.BASIC)


def ring(size: float, share: float, fill: Color, text: str, lang: Lang) -> bytes:
    sketch = Sketch(size, size)
    thick = size * 0.09
    middle, radius = size / 2, (size - thick) / 2
    for part, ink in ((1.0, color("sunk")), (min(1.0, max(share, 0.004)), fill)):
        end = OPEN + TURN * part
        box = [round(edge * DOTS * FINE) for edge in (0, 0, size, size)]
        sketch.pen.arc(box, OPEN, end, ink, round(thick * DOTS * FINE))
        for angle in (OPEN, end):
            x, y = middle + radius * cos(radians(angle)), middle + radius * sin(radians(angle))
            sketch.bar(x - thick / 2, y - thick / 2, thick, thick, ink)
    sketch.number(middle, middle, text, size * (0.25 if len(text) < 5 else 0.2), lang)
    return sketch.png()


def strip(width: float, height: float, pieces: Sequence[Piece], *, track: Color | None = None, dot: tuple[float, Color] | None = None) -> bytes:
    """Pieces along a track, and a dot on them for a person."""
    sketch = Sketch(width, height)
    if track:
        sketch.bar(0, 0, width, height, track)
    for start, end, fill in pieces:
        long = max((end - start) * width, height * 0.5)
        sketch.bar(min(start * width, width - long), 0, long, height, fill, radius=height * 0.4 if dot else 9)
    if dot:
        x = min(width - height, max(0, dot[0] * width - height / 2))
        sketch.bar(x, 0, height, height, WHITE)
        sketch.bar(x + height * 0.14, height * 0.14, height * 0.72, height * 0.72, dot[1])
    return sketch.png()


def days(width: float, height: float, marks: Sequence[Mark], lang: Lang) -> bytes:
    """Commits by day, cut into the colours of the legend, with the number over each day."""
    sketch = Sketch(width, height)
    most = max((day.value or 0 for day in marks), default=0) or 1
    step, room = width / max(1, len(marks)), height - 4
    wide = min(11.0, step * 0.8)
    for place, day in enumerate(marks):
        top = height
        for piece in day.parts:
            high = max(0.9, room * (piece.value or 0) / most)
            top -= high
            sketch.bar(place * step + (step - wide) / 2, top, wide, high - 0.35, soft(color(piece.hue), 0.88), radius=1.3)
        if day.value:
            sketch.number(place * step + step / 2, top - 2, day.text, min(2.6, step * 0.42), lang, "ink-2")
    return sketch.png()
