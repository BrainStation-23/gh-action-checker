"""A report as a PDF. The fonts travel in it, and Bangla letters are joined the way they are written."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any, Final

from app.enums import ColumnKind
from app.modules.reports.columns import NUMBERS, Column
from app.modules.reports.files.sheet import Sheet
from app.settings import RESOURCES

FONTS: Final = RESOURCES / "fonts"
INK, SOFT, LINE, HEAD, ACCENT = (28, 30, 36), (91, 96, 108), (222, 224, 230), (245, 246, 248), (209, 74, 0)
WEIGHTS: Final = {ColumnKind.NUMBER: 10, ColumnKind.PERCENT: 8, ColumnKind.DAY: 11, ColumnKind.MOMENT: 14, ColumnKind.CHOICE: 13, ColumnKind.TEXT: 14, ColumnKind.PERIOD: 11}
WIDE: Final = 40
LONGEST: Final = 220
MOST_BARS: Final = 7


def _weight(column: Column) -> int:
    return WIDE if column.wide else 24 if column.key == "learner" else WEIGHTS[column.kind]


def _paper(sheet: Sheet) -> Any:
    from fpdf import FPDF

    class Paper(FPDF):
        def footer(self) -> None:
            self.set_y(-11)
            self.set_font("latin", size=8)
            self.set_text_color(*SOFT)
            self.cell(0, 5, sheet.digits(f"{self.page_no()}"), align="R")

    paper = Paper(orientation="L", format="A4")
    for family in ("latin", "bangla"):
        paper.add_font(family, "", FONTS / f"{family}-400.ttf")
        paper.add_font(family, "B", FONTS / f"{family}-600.ttf")
    paper.set_fallback_fonts(["bangla"], exact_match=False)
    paper.set_text_shaping(True)
    paper.set_margins(12, 12)
    paper.set_auto_page_break(True, 15)
    paper.set_title(sheet.title)
    paper.set_lang(sheet.lang)
    paper.add_page()
    return paper


def _top(paper: Any, sheet: Sheet) -> None:
    paper.set_text_color(*INK)
    paper.set_font("latin", "B", 20)
    paper.cell(0, 10, sheet.title, new_x="LMARGIN", new_y="NEXT")
    paper.set_font("latin", size=9.5)
    paper.set_text_color(*SOFT)
    for text in (sheet.about, " · ".join(f"{name}: {value}" for name, value in sheet.filters())):
        if text:
            paper.multi_cell(0, 5.4, text, new_x="LMARGIN", new_y="NEXT")
    paper.ln(4)


def _bars(paper: Any, sheet: Sheet) -> None:
    """The counts of the first choices that are not the learner, side by side."""
    shown = [(key, counts[:MOST_BARS]) for key, counts in sheet.counts.items() if key not in {"learner", "module"} and sheet.table.column(key)][:3]
    if not shown or not sheet.rows:
        return
    gap, top = 10, paper.get_y()
    width = (paper.epw - gap * (len(shown) - 1)) / len(shown)
    for at, (key, counts) in enumerate(shown):
        left = paper.l_margin + at * (width + gap)
        most = max(count for _, count in counts)
        paper.set_xy(left, top)
        paper.set_font("latin", "B", 9)
        paper.set_text_color(*INK)
        paper.cell(width, 5, sheet.head(key))
        paper.set_font("latin", size=8)
        for step, (label, count) in enumerate(counts):
            line = top + 6.5 + step * 5.2
            paper.set_xy(left, line)
            paper.set_text_color(*SOFT)
            paper.cell(width * 0.38, 4, label[:26])
            paper.set_fill_color(*ACCENT)
            paper.rect(left + width * 0.4, line + 0.8, max(1.8, width * 0.46 * count / most), 2.6, style="F", round_corners=True, corner_radius=0.8)
            paper.set_xy(left + width * 0.88, line)
            paper.cell(width * 0.12, 4, sheet.digits(f"{count:,}"), align="R")
    paper.set_xy(paper.l_margin, top + 6.5 + 5.2 * max(len(counts) for _, counts in shown) + 5)


def write(sheets: Sequence[Sheet]) -> bytes:
    paper = _paper(sheets[0])
    for at, sheet in enumerate(sheets):
        if at:
            paper.add_page()
        _section(paper, sheet)
    return bytes(paper.output())


def _section(paper: Any, sheet: Sheet) -> None:
    from fpdf.enums import TableBordersLayout
    from fpdf.fonts import FontFace

    _top(paper, sheet)
    _bars(paper, sheet)
    columns = sheet.table.columns
    paper.set_font("latin", size=7.6 if len(columns) > 9 else 8.4)
    paper.set_text_color(*INK)
    paper.set_draw_color(*LINE)
    paper.set_fill_color(255, 255, 255)
    paper.set_line_width(0.2)
    with paper.table(
        col_widths=tuple(_weight(column) for column in columns),
        text_align=tuple("RIGHT" if column.kind in NUMBERS else "LEFT" for column in columns),
        borders_layout=TableBordersLayout.HORIZONTAL_LINES,
        headings_style=FontFace(emphasis="BOLD", color=SOFT, fill_color=HEAD),
        line_height=4.6,
        padding=(1.3, 1.4),
        v_align="TOP",
    ) as table:
        table.row(sheet.heads)
        for row in sheet.rows:
            table.row([text if len(text) <= LONGEST else f"{text[:LONGEST]}…" for text in sheet.cells(row)])
        if sheet.totals:
            table.row(sheet.total_cells(), style=FontFace(emphasis="BOLD"))
