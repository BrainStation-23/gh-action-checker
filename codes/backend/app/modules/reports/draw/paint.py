"""The colours of styles/tokens.css as they are in the light, for files that cannot read it."""

from __future__ import annotations

from collections.abc import Mapping
from functools import lru_cache
from math import cos, radians, sin
from typing import Final

from app.modules.reports.digests.model import Mark

type Oklch = tuple[float, float, float]
type Color = tuple[int, int, int]

HUES: Final[Mapping[str, Oklch]] = {
    "ink": (0.2, 0.015, 265),
    "ink-2": (0.4, 0.012, 265),
    "ink-3": (0.49, 0.01, 265),
    "line": (0.9, 0.004, 265),
    "sunk": (0.955, 0.003, 265),
    "green": (0.72, 0.15, 158),
    "amber": (0.83, 0.145, 84),
    "red": (0.68, 0.165, 20),
    "blue": (0.67, 0.14, 248),
    "grey": (0.8, 0.004, 265),
    "green-ink": (0.5, 0.115, 157),
    "amber-ink": (0.5, 0.105, 70),
    "red-ink": (0.52, 0.18, 18),
    "blue-ink": (0.49, 0.17, 257),
    "grey-ink": (0.46, 0.01, 265),
    "chart-1": (0.71, 0.15, 42),
    "chart-2": (0.68, 0.105, 195),
    "chart-3": (0.78, 0.135, 82),
    "chart-4": (0.655, 0.135, 264),
    "chart-5": (0.71, 0.15, 6),
    "chart-6": (0.65, 0.145, 303),
    "chart-rest": (0.78, 0.008, 265),
    "tile-sky": (0.72, 0.125, 230),
    "tile-violet": (0.66, 0.17, 305),
    "tile-pink": (0.7, 0.16, 355),
    "tile-peach": (0.76, 0.13, 56),
}
WARM: Final = (0.76, 0.115)
SKY, DAWN = 236, 402
"""Where the warmth of a loss starts and ends on the colour wheel."""


MOST_SHADES: Final = 512
"""A mark's warmth can be any number, so there is no end of shades."""


def _curved(light: float) -> int:
    clear = min(1.0, max(0.0, light))
    return round(255 * (12.92 * clear if clear <= 0.0031308 else 1.055 * clear ** (1 / 2.4) - 0.055))


@lru_cache(MOST_SHADES)
def _drawn(light: float, strength: float, hue: float) -> Color:
    green_red, blue_yellow = strength * cos(radians(hue)), strength * sin(radians(hue))
    long = (light + 0.3963377774 * green_red + 0.2158037573 * blue_yellow) ** 3
    middle = (light - 0.1055613458 * green_red - 0.0638541728 * blue_yellow) ** 3
    short = (light - 0.0894841775 * green_red - 1.2914855480 * blue_yellow) ** 3
    return (
        _curved(4.0767416621 * long - 3.3077115913 * middle + 0.2309699292 * short),
        _curved(-1.2684380046 * long + 2.6097574011 * middle - 0.3413193965 * short),
        _curved(-0.0041960863 * long - 0.7034186147 * middle + 1.7076147010 * short),
    )


def color(name: str) -> Color:
    return _drawn(*HUES.get(name, HUES["grey"]))


def color_of(mark: Mark) -> Color:
    """The colour a mark names, or as warm as its heat."""
    if mark.hue:
        return color(mark.hue)
    warmth = min(1.0, max(0.0, (mark.heat - 0.2) / 0.6))
    return _drawn(*WARM, SKY + (DAWN - SKY) * warmth)


def soft(shade: Color, share: float) -> Color:
    """A colour as a wash on white paper."""
    red, green, blue = (round(255 - (255 - part) * share) for part in shade)
    return red, green, blue


def hexed(shade: Color) -> str:
    return "{:02X}{:02X}{:02X}".format(*shade)
