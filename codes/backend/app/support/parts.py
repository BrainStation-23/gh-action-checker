"""An answer put together out of parts, where one that breaks costs only itself.

The others stand. The answer names the missing one in `broken`, with the number of its line in the log: the page shows the
trouble in that part's place, and the rest as ever.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from typing import Any, Final

from app.contracts import Json
from app.support.journal import ASKED, Journal, new_number

BROKEN: Final = "broken"


class Parts:
    def __init__(self, log: Journal, whole: str) -> None:
        self._log = log
        self._whole = whole
        self.broken: dict[str, str] = {}

    def take[Made](self, keys: Sequence[str], make: Callable[[], Made], instead: Made) -> Made:
        """What `make` gives, or `instead`. `keys` are what the answer lacks then."""
        try:
            return make()
        except Exception as error:
            number = ASKED.get() or new_number()
            self._log.fault("a part of an answer is left out", error, answer=self._whole, lacks=", ".join(keys), hint="the rest is given", request_id=number)
            self.broken |= dict.fromkeys(keys, number)
            return instead

    def fields(self, keys: Sequence[str], make: Callable[[], Json]) -> Json:
        """Like `take`, for fields of the answer: none of them when they break."""
        return self.take(keys, make, dict[str, Any]())

    def rows(self, key: str, make: Callable[[], list[Json]]) -> list[Json]:
        """Like `take`, for a list: an empty one when it breaks."""
        return self.take((key,), make, list[Json]())

    def named(self) -> Json:
        """`broken` for the answer, when something is missing."""
        return {BROKEN: self.broken} if self.broken else {}
