"""The tokens the work with AI took: what a log wrote down, and a guess at all of it. The guess is a range with its parts."""

from __future__ import annotations

from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Final, Self

from app.contracts import Json
from app.modules.activity.logs import Bill
from app.modules.activity.models import ModelRules

AMOUNTS: Final = ("input", "output", "cacheRead", "cacheWrite")
MOST: Final = 1e12


@dataclass(frozen=True, slots=True)
class TokenRules:
    chars_per_token: int
    chars_per_line: int
    per_question: int
    per_helper: int

    @classmethod
    def read(cls, data: Json) -> Self:
        rules = data["tokens"]
        return cls(rules["charsPerToken"], rules["charsPerLine"], rules["perQuestion"], rules["perHelper"])

    def shown(self) -> Json:
        return {"perQuestion": self.per_question, "perHelper": self.per_helper, "charsPerToken": self.chars_per_token}


def estimate(papers: Mapping[str, int], log: Json, commits: Sequence[Json], rules: TokenRules) -> Json:
    """`least` is what was written; `most` adds what every question and helper usually sends along."""
    documents = papers["bytes"] // rules.chars_per_token
    signed = sum(one["added"] for one in commits if one["signed"])
    code = signed * rules.chars_per_line // rules.chars_per_token
    asked, helpers = log["asked"] * rules.per_question, log["helpers"] * rules.per_helper
    least = documents + code
    return {"least": least, "most": least + asked + helpers, "documents": documents, "code": code, "asked": asked, "helpers": helpers, "lines": signed}


def _number(text: str) -> float:
    """An amount of a log. What is none, like "nan" or "1e999", is 0."""
    try:
        amount = float(text.replace(",", "").strip().lstrip("$"))
    except ValueError:
        return 0
    return amount if 0 <= amount < MOST else 0


def add_up(bills: Sequence[Bill], rules: ModelRules) -> Json:
    """What the logs themselves wrote down, stage by stage: a count, not a guess. `opus-5-5=4.21; sonnet-5-5=0.40` is a price by model."""
    prices: Counter[tuple[str, str]] = Counter()
    for bill in bills:
        for part in bill.amounts.get("models", "").split(";"):
            name, _, price = part.partition("=")
            for found in rules.named(name):
                prices[found] += round(_number(price) * 100)
    return {
        "stages": len(bills),
        **{name: int(sum(_number(bill.amounts.get(name, "")) for bill in bills)) for name in AMOUNTS},
        "cost": round(sum(_number(bill.amounts.get("cost", "")) for bill in bills), 2),
        "models": [{"maker": maker, "model": model, "cost": cents / 100} for (maker, model), cents in prices.most_common()],
    }
