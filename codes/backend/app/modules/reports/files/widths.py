"""How the columns of a table share the width of a page: by what stands in them, and none narrower than its longest word."""

from __future__ import annotations

from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass
from typing import Final

from app.modules.reports.files.sheet import Sheet
from app.modules.reports.files.tints import is_tinted

NAMED: Final = 0.58
"""A name goes over two lines, not one line for each of its words."""
EARLY: Final = 2 / 5
"""Of the width that is left, the part that first goes to the columns a little more keeps on one line."""
MEASURED: Final = 24
"""Of the texts of a column only the longest are measured."""


@dataclass(frozen=True, slots=True)
class Need:
    """The width a column cannot go under, and the width at which nothing in it breaks."""

    least: float
    most: float


def _longest(texts: Iterable[str]) -> list[str]:
    return sorted(set(texts), key=len, reverse=True)[:MEASURED]


def needs(sheet: Sheet, wide: Callable[[str, bool], float], pad: float, cap: float) -> list[Need]:
    """`wide` measures a text, bold or not. A single word longer than `cap` is broken after all."""
    lines = [sheet.cells(row) for row in sheet.rows]
    ends = sheet.total_cells() if sheet.totals else [""] * len(sheet.heads)
    found = []
    for index, head in enumerate(sheet.heads):
        cells = _longest(line[index] for line in lines)
        words = _longest(word for text in cells for word in text.split(" "))
        bold = (head, ends[index])
        least = max([wide(word, True) for text in bold for word in text.split(" ")] + [wide(word, False) for word in words], default=0)
        most = max([wide(text, True) for text in bold] + [wide(text, False) for text in cells])
        if sheet.table.columns[index].key == "learner":
            least = max(least, most * NAMED)
        edge = pad * 1.5 if is_tinted(sheet, sheet.table.columns[index].key) else pad
        found.append(Need(min(cap, least) + edge, max(min(cap, least), most) + edge))
    return found


def shared(asked: Sequence[Need], room: float) -> list[float] | None:
    """Every column gets its least; what is left goes to those that want more. None: there is no room for that."""
    least, most = sum(need.least for need in asked), sum(need.most for need in asked)
    if least > room:
        return None
    if most <= room:
        return [need.most * room / most for need in asked]
    widths, spare = [need.least for need in asked], room - least
    early = spare * EARLY
    for index in sorted(range(len(asked)), key=lambda index: asked[index].most - asked[index].least):
        gap = asked[index].most - asked[index].least
        if gap > early:
            break
        widths[index] += gap
        early -= gap
        spare -= gap
    while spare > 0.01:
        pulls = [max(0.0, need.most - width) ** 0.8 for need, width in zip(asked, widths, strict=True)]
        pull, given = sum(pulls), 0.0
        for index, need in enumerate(asked):
            more = min(need.most - widths[index], spare * pulls[index] / pull) if pulls[index] else 0.0
            widths[index] += more
            given += more
        spare -= given
    return widths


def forced(asked: Sequence[Need], room: float) -> list[float]:
    total = sum(need.least for need in asked)
    return [need.least * room / total for need in asked]
