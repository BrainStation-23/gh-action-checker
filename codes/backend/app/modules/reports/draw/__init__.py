"""What every file is drawn with: the fonts, the colours and a page to draw on."""

from __future__ import annotations

from typing import Final

from app.settings import RESOURCES

FONTS: Final = RESOURCES / "fonts"
OFFICE_FONT: Final = "Arial"
"""Word and Excel files carry no font: this one is on every machine and in every viewer."""
