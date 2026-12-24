"""A page blurs what tells who somebody is; a saved file would say it aloud. So a file about people is only made for a
reader who hides nothing. The page says what it hides with `unseen`; who says nothing hides what the site hides at first."""

from __future__ import annotations

from collections.abc import Callable
from typing import Final

from fastapi import HTTPException, Request

from app.contracts import Asked
from app.settings import NOTHING, Settings

UNSEEN: Final = "unseen"

type Shown = Callable[[Request], Asked]


def shown_to(settings: Settings) -> Shown:
    def shown(request: Request) -> Asked:
        """The question without `unseen`, or 403 while anything is hidden. A word nobody knows hides too much, never too little."""
        asked = request.query_params.multi_items()
        said = [value for name, value in asked if name == UNSEEN]
        if any(value != NOTHING for value in said or settings.hidden):
            raise HTTPException(403, "hidden")
        return [(name, value) for name, value in asked if name != UNSEEN]

    return shown
