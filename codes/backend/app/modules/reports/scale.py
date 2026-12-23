"""The steps a number of a report is picked by, and how many rows stand at each of them."""

from __future__ import annotations

import math
from bisect import bisect_right
from collections.abc import Sequence
from itertools import count, pairwise
from typing import Final

from app.enums import ColumnKind

type Step = tuple[float, float]
"""From and to. The same number twice where every value has a step of its own."""
type Counted = tuple[float, float, int]

PERCENT_STEP: Final = 5
MOST: Final = 24
ROUND: Final = (1, 2, 5)
GROWING: Final = (1, 2, 3, 5, 7)
CROWDED: Final = 0.6
"""With more than this share of the rows in the first two even steps, the steps grow with the number instead."""
FEW: Final = 4
"""So few growing steps are no scale to pick from: the even ones are used."""


def counted(kind: ColumnKind, every: Sequence[float], left: Sequence[float]) -> list[Counted]:
    """The scale comes from every row, so it stands still while the other filters change what is `left`."""
    steps = _steps(kind, every)
    starts = [low for low, _ in steps]
    found = [0] * len(steps)
    for value in left if steps else ():
        found[max(0, bisect_right(starts, value) - 1)] += 1
    return [(low, high, number) for (low, high), number in zip(steps, found, strict=True)]


def _steps(kind: ColumnKind, values: Sequence[float]) -> list[Step]:
    if not values or min(values) == max(values):
        return []
    if kind is ColumnKind.PERCENT:
        return [(low, low + PERCENT_STEP) for low in range(0, 100, PERCENT_STEP)]
    low, high = min(values), max(values)
    whole = all(value == int(value) for value in values)
    if whole and high - low < MOST:
        return [(value, value) for value in range(int(low), int(high) + 1)]
    even = _even(low, high)
    crowd = sum(value < even[2] for value in values) if len(even) > 2 else 0
    grown = _growing(low, high, whole) if low >= 0 and crowd > CROWDED * len(values) else []
    return list(pairwise(grown if len(grown) > FEW else even))


def _even(low: float, high: float) -> list[float]:
    least = (high - low) / MOST
    size = 10 ** math.floor(math.log10(least))
    step = next(size * by for by in (*ROUND, 10) if size * by >= least)
    first, last = math.floor(low / step), math.ceil(high / step)
    return [_plain(index * step) for index in range(first, last + 1)]


def _growing(low: float, high: float, whole: bool) -> list[float]:
    """0, 1, 2, 3, 5, 7, 10, 20 and so on, as far as the numbers go."""
    smallest = 0 if whole else -2
    edges = [0.0]
    for power in count(smallest):
        edges += [_plain(by * 10.0**power) for by in GROWING]
        if edges[-1] >= high:
            break
    start = bisect_right(edges, low) - 1
    end = next(index for index, edge in enumerate(edges) if edge >= high)
    return edges[start : end + 1]


def _plain(value: float) -> float:
    value = round(value, 4)
    return int(value) if value == int(value) else value
