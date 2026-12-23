"""An A4 page to draw on: words in both scripts, bars, rings and pills. Places are in millimetres, text in points."""

from __future__ import annotations

from collections.abc import Callable, Iterator, Sequence
from contextlib import contextmanager
from dataclasses import dataclass
from math import cos, radians, sin
from typing import Any, Final

from app.modules.reports.draw import FONTS
from app.modules.reports.draw.paint import Color, color, hexed, soft

HIGH: Final = 297.0
SIDE: Final = 14.0
FULL: Final = 210.0 - 2 * SIDE
TOP: Final = 21.0
END: Final = HIGH - 17.0
POINT: Final = 0.3528
TEXT, TITLE, SPARES = "allo", "title", ("spare", "bangla")
"""The faces of the site. A sign the first two do not have comes from the spares."""
LARGE: Final = 11.5
"""From this size on a text wears the face that is drawn for titles."""
LOOSE: Final = 0.018
"""The room between the thin letters of that face, for each point of size: its figures stand close."""
LEADING: Final = 1.34
WHITE: Final[Color] = (255, 255, 255)
OPEN: Final = 135
TURN: Final = 270
"""A ring starts at the lower left, and goes this far around."""


@dataclass(frozen=True, slots=True)
class Size:
    """A sheet of paper."""

    wide: float
    high: float

    @property
    def full(self) -> float:
        return self.wide - 2 * SIDE

    @property
    def end(self) -> float:
        return self.high - 17.0


TALL: Final = Size(210.0, HIGH)
LYING: Final = Size(HIGH, 210.0)


@dataclass(frozen=True, slots=True)
class Block:
    """Something of a known height that the end of a page never cuts. `head` comes back on top of a new page."""

    height: float
    draw: Callable[[float], None]
    head: Block | None = None


@dataclass(frozen=True, slots=True)
class Margins:
    """What stands on every page, outside of what is drawn on it."""

    left: str
    right: str
    foot: str
    page: Callable[[int], str]


def paper_of(margins: Margins, title: str, lang: str, size: Size = TALL) -> Any:
    from fpdf import FPDF

    class Paper(FPDF):
        def header(self) -> None:
            self.set_text_color(*color("ink"))
            self.set_font(TEXT, "B", 8.2)
            self.set_xy(SIDE, 9)
            self.cell(size.full * 0.64, 4, margins.left)
            self.set_text_color(*color("ink-3"))
            self.set_font(TEXT, size=8.2)
            self.set_xy(SIDE + size.full * 0.66, 9)
            self.cell(size.full * 0.34, 4, margins.right, align="R")

        def footer(self) -> None:
            self.set_text_color(*color("ink-3"))
            self.set_font(TEXT, size=8.2)
            self.set_xy(SIDE, size.high - 12)
            self.cell(size.full / 2, 4, margins.foot)
            self.cell(size.full / 2, 4, margins.page(self.page_no()), align="R")

    paper = Paper(orientation="L" if size.wide > size.high else "P", format="A4")
    for family in (TEXT, TITLE, *SPARES):
        paper.add_font(family, "", FONTS / f"{family}-400.ttf")
        paper.add_font(family, "B", FONTS / f"{family}-600.ttf")
    paper.set_fallback_fonts([*SPARES], exact_match=False)
    paper.set_text_shaping(True)
    paper.set_auto_page_break(False)
    paper.set_margins(SIDE, 0)
    paper.c_margin = 0
    paper.set_title(title)
    paper.set_author(margins.foot)
    paper.set_lang(lang)
    paper.add_page()
    return paper


def placed(blocks: Sequence[Block], end: float = END, page: int = 1) -> list[tuple[int, float]]:
    """The page of each block, from the given one on, and how far down it stands there."""
    top, found = TOP, []
    for block in blocks:
        if top > TOP and top + block.height > end:
            page, top = page + 1, TOP + (block.head.height if block.head else 0)
        found.append((page, top))
        top += block.height
    return found


def joined(blocks: Sequence[Block]) -> Block:
    """Blocks that stay on one page."""

    def draw(y: float) -> None:
        for block in blocks:
            block.draw(y)
            y += block.height

    return Block(sum(block.height for block in blocks), draw)


def drawn(paper: Any, blocks: Sequence[Block], places: Sequence[tuple[int, float]]) -> None:
    for block, (page, top) in zip(blocks, places, strict=True):
        if page > paper.page_no():
            paper.add_page()
            if block.head and top > TOP:
                block.head.draw(TOP)
        block.draw(top)


class Canvas:
    def __init__(self, paper: Any) -> None:
        self.paper = paper

    def _font(self, size: float, bold: bool) -> None:
        self.paper.set_font(TITLE if size >= LARGE else TEXT, "B" if bold else "", size)
        self.paper.set_char_spacing(size * LOOSE if size >= LARGE and not bold else 0)
        # a line in both scripts leaves the wrong font behind, so each text names its own again
        self.paper.current_font_is_set_on_page = False

    def wide(self, text: str, size: float, *, bold: bool = False) -> float:
        self._font(size, bold)
        return float(self.paper.get_string_width(text))

    def fitted(self, text: str, width: float, size: float, *, bold: bool = False) -> str:
        """The text on one line, cut at its end when there is no room."""
        if self.wide(text, size, bold=bold) <= width:
            return text
        while text and self.wide(f"{text}…", size, bold=bold) > width:
            text = text[:-1].rstrip()
        return f"{text}…"

    def text(self, x: float, y: float, width: float, text: str, size: float, *, bold: bool = False, ink: str = "ink", align: str = "L") -> None:
        shown = self.fitted(text, width, size, bold=bold)
        self.paper.set_text_color(*color(ink))
        self.paper.set_xy(x, y)
        self.paper.cell(width, size * POINT * LEADING, shown, align=align)

    @contextmanager
    def even(self) -> Iterator[None]:
        """Digits of one width, so the numbers of a column stand under each other."""
        self.paper.set_text_shaping(True, features={"tnum": True})
        try:
            yield
        finally:
            self.paper.set_text_shaping(True)

    def lines(self, text: str, width: float, size: float, *, bold: bool = False, most: int = 99) -> list[str]:
        if not text:
            return []
        self._font(size, bold)
        found: list[str] = self.paper.multi_cell(width, size * POINT * LEADING, text, align="L", dry_run=True, output="LINES")
        if len(found) <= most:
            return found
        return [*found[: most - 1], self.fitted(f"{found[most - 1]} {found[most]}", width, size, bold=bold)]

    def written(self, x: float, y: float, width: float, lines: Sequence[str], size: float, *, bold: bool = False, ink: str = "ink", align: str = "L") -> float:
        """Lines under each other. Gives the place under the last one."""
        for line in lines:
            self.text(x, y, width + 0.4, line, size, bold=bold, ink=ink, align=align)
            y += size * POINT * LEADING
        return y

    def bar(self, x: float, y: float, width: float, height: float, fill: Color, *, radius: float = 9, edge: Color | None = None) -> None:
        if width <= 0:
            return
        self.paper.set_fill_color(*fill)
        if edge:
            self.paper.set_draw_color(*edge)
            self.paper.set_line_width(0.22)
        round_ = min(radius, width / 2 - 0.01, height / 2 - 0.01)
        self.paper.rect(x, y, width, height, style="FD" if edge else "F", round_corners=round_ > 0.1, corner_radius=round_)

    def line(self, x: float, y: float, to_x: float, to_y: float, ink: Color, *, dash: float = 0) -> None:
        self.paper.set_draw_color(*ink)
        self.paper.set_line_width(0.2)
        self.paper.set_dash_pattern(dash, dash)
        self.paper.line(x, y, to_x, to_y)
        self.paper.set_dash_pattern()

    def ring(self, x: float, y: float, size: float, share: float, fill: Color) -> None:
        thick = size * 0.09
        radius = (size - thick) / 2
        for part, ink in ((1.0, color("sunk")), (min(1.0, share), fill)):
            if part > 0:
                self._arc(x + size / 2, y + size / 2, radius, part, thick, ink)

    def _arc(self, x: float, y: float, radius: float, share: float, thick: float, ink: Color) -> None:
        end = radians(OPEN + TURN * max(share, 0.004))
        with self.paper.new_path() as path:
            path.style.fill_color = None
            path.style.stroke_color = f"#{hexed(ink)}"
            path.style.stroke_width = thick
            path.style.stroke_cap_style = "round"
            path.style.auto_close = False
            path.move_to(x + radius * cos(radians(OPEN)), y + radius * sin(radians(OPEN)))
            path.arc_to(radius, radius, 0, TURN * share > 180, True, x + radius * cos(end), y + radius * sin(end))

    def face(self, x: float, y: float, size: float, name: str, fill: Color) -> None:
        """The first letters of a name in a round spot, the same as in the app."""
        self.bar(x, y, size, size, soft(fill, 0.42))
        words = [word for word in name.split() if not word.endswith(".")] or [name or "?"]
        letters = "".join(word[0] for word in dict.fromkeys((words[0], words[-1]))).upper()
        self.text(x, y + size / 2 - size * 0.27, size, letters, size * 1.15, bold=True, ink="ink-2", align="C")
