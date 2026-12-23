"""What every file is drawn with: the fonts, the colours and a page to draw on."""

from __future__ import annotations

from typing import Final

from app.settings import RESOURCES

FONTS: Final = RESOURCES / "fonts"
OFFICE_FONT: Final = "Arial"
"""Word and Excel files name a font that has to be there already: this one is on every machine and in every viewer. One put inside
a Word file is read by Word alone; a preview or a phone shows it in Times."""
