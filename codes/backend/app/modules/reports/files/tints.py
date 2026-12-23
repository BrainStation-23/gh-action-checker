"""The colours of a report's file: of a value that is good or bad, of its graphs and of its figures."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Final

from app.enums import ColumnTotal, Status
from app.modules.reports.files.sheet import NO, YES, Sheet

SAID: Final[Mapping[str, Mapping[str, str]]] = {
    "status": {Status.PASS: "green", Status.PARTIAL: "amber", Status.FAIL: "red"},
    "passed": {YES: "green", NO: "red"},
    "tested": {YES: "green"},
}
"""The page colours these by itself; a file has to be told."""
GRAPHS: Final = ("chart-4", "chart-2", "chart-6")
TILES: Final = ("tile-sky", "tile-violet", "tile-pink", "green", "tile-peach")


def tint(sheet: Sheet, key: str, value: object) -> str:
    """The name of a value's colour, empty for one that is neither good nor bad."""
    if not isinstance(value, str):
        return ""
    if key in SAID:
        return SAID[key].get(value, "grey")
    return sheet.table.tones.get(key, {}).get(value, "")


def is_tinted(sheet: Sheet, key: str) -> bool:
    return key in SAID or key in sheet.table.tones


def figures(sheet: Sheet) -> list[tuple[str, str]]:
    """The sums and averages of the first numbers, by the name of their column."""
    told = [(column, sheet.totals[column.key]) for column in sheet.table.columns if column.key in sheet.totals]
    mean = sheet.say("rep.mean")
    return [(f"{sheet.head(column.key)}{f', {mean}' if column.total is ColumnTotal.MEAN else ''}", sheet.text(column, value)) for column, value in told[: len(TILES)]]
