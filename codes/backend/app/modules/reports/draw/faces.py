"""The faces of the site, put inside a web page so it looks the same on every machine."""

from __future__ import annotations

import re
from base64 import b64encode
from functools import cache
from typing import Final

from app.modules.reports.draw import FONTS

BANGLA: Final = re.compile(r"[\u0980-\u09ff]")
FACES: Final = (("Allo", "400 700", "allo"), ("Allo Title", "600", "title-600"))
OF_BANGLA: Final = (("Potro Sans Bangla", "400", "bangla-400"), ("Potro Sans Bangla", "600 700", "bangla-600"))
"""Its name, its weights and its file."""


@cache
def _rule(name: str, weight: str, file: str) -> str:
    data = b64encode((FONTS / f"{file}.woff2").read_bytes()).decode()
    return f'@font-face {{ font-family: "{name}"; font-weight: {weight}; src: url(data:font/woff2;base64,{data}) format("woff2"); }}'


def web_faces(text: str) -> str:
    """The rules that carry the faces a page needs. The Bangla one comes along only when the page has Bangla."""
    return "\n".join(_rule(*face) for face in (*FACES, *(OF_BANGLA if BANGLA.search(text) else ())))
