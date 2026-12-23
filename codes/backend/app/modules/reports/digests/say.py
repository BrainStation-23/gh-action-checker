"""The words of one language, with numbers, days and lists written its way."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date

from app.enums import Lang
from app.support.answers import numerals


@dataclass(frozen=True, slots=True)
class Say:
    words: Mapping[str, str]
    lang: Lang

    def __call__(self, key: str, **values: object) -> str:
        """A text by its key. "one|many" picks by `n`."""
        one, _, many = self.words[key].partition("|")
        text = many if many and values.get("n") != 1 else one
        return text.format(**{name: self.number(value) if isinstance(value, int | float) else value for name, value in values.items()})

    def number(self, value: float) -> str:
        return self.digits(f"{value:,.1f}".removesuffix(".0"))

    def percent(self, share: float) -> str:
        return f"{self.number(share * 100)}%"

    def digits(self, text: str) -> str:
        return numerals(self.lang, text)

    def day(self, stamp: str, months: str = "dig.months.short") -> str:
        """`2026-12-09` as "9 Dec"."""
        day = date.fromisoformat(stamp[:10])
        return self.digits(f"{day.day} {self.words[months].split()[day.month - 1]}")

    def full_day(self, stamp: str) -> str:
        return f"{self.day(stamp, 'dig.months')} {self.digits(stamp[:4])}" if stamp else ""

    def names(self, list_of: Sequence[str]) -> str:
        *first, last = list_of or ("",)
        return self("dig.and", a=", ".join(first), b=last) if first else last
