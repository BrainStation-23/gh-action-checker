"""Marks, categories and the pass decision, all read from config/scoring.yml; a module's `scoring:` block in
module.yml overrides it (categories and items merge by key; pass, bands and partial replace). The scoreboard, the reports
and the results site use only this module, so a rule changes in one file.

Each item reads one check's result, or some of its parts (`only` / `except` by part name). A partial result earns
the share of its parts that passed (`partial: ratio`), a fixed half (`half`) or nothing (`none`).
"""

from __future__ import annotations

import copy
from dataclasses import dataclass
from functools import cache
from typing import Any

import yaml

from config import ROOT

COUNTED = {"pass", "fail", "partial"}


@cache
def _base() -> dict[str, Any]:
    data = yaml.safe_load((ROOT / "config" / "scoring.yml").read_text(encoding="utf-8"))
    return data if isinstance(data, dict) else {}


def _merge_items(items: list[dict[str, Any]], changes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    merged = {str(item["key"]): dict(item) for item in items}
    for change in changes:
        key = str(change.get("key", ""))
        if change.get("drop"):
            merged.pop(key, None)
            continue
        merged[key] = {**merged.get(key, {}), **change}
    return list(merged.values())


def rules(override: dict[str, Any] | None = None) -> dict[str, Any]:
    """The scoring rules for one module."""
    found = copy.deepcopy(_base())
    change = override or {}
    for key in ("pass", "partial", "bands", "statuses"):
        if key in change:
            found[key] = change[key]
    for key, value in (change.get("categories") or {}).items():
        found.setdefault("categories", {})[key] = {**found.get("categories", {}).get(key, {}), **value}
    if change.get("items"):
        found["items"] = _merge_items(found.get("items", []), list(change["items"]))
    return found


@dataclass(frozen=True)
class Mark:
    key: str
    title: str
    short: str
    category: str
    status: str
    share: float
    marks: float
    detail: str

    @property
    def counted(self) -> bool:
        return self.status != "na"

    @property
    def earned(self) -> float:
        return round(self.marks * self.share, 2) if self.counted else 0.0


@dataclass(frozen=True)
class Summary:
    earned: float
    total: float
    percent: float
    band: str
    passed: bool
    needs: list[str]
    should: list[str]

    @property
    def result_text(self) -> str:
        return "passed" if self.passed else "needs " + ", ".join(self.needs)


def is_picked(item: dict[str, Any], name: object) -> bool:
    """Whether a part of the check counts for this item. A name in only / except also means what begins with it and a
    dash: codeql is codeql-csharp too."""
    part = str(name).lower()

    def named(key: str) -> bool:
        return any(part == word or part.startswith(f"{word}-") for word in (str(one).lower() for one in item.get(key) or []))

    return (not item.get("only") or named("only")) and not named("except")


def _parts(check: dict[str, Any], item: dict[str, Any]) -> list[dict[str, Any]] | None:
    parts = [part for part in check.get("items") or [] if isinstance(part, dict)]
    if not item.get("only") and not item.get("except"):
        return None
    return [part for part in parts if is_picked(item, part.get("name", ""))]


def _share(parts: list[dict[str, Any]]) -> float:
    # A part with no result (it timed out or crashed) earns nothing but stays in the count, so it never gives free marks.
    counted = [str(part.get("status")) for part in parts if part.get("status") in COUNTED | {"missing"}]
    if not counted:
        return 0.0
    return (counted.count("pass") + 0.5 * counted.count("partial")) / len(counted)


def _status_of(share: float) -> str:
    if share >= 1:
        return "pass"
    return "fail" if share <= 0 else "partial"


def _partial(share: float, mode: str) -> float:
    if mode == "half":
        return 0.5
    if mode == "none":
        return 0.0
    return share


def _from_parts(item: dict[str, Any], check: dict[str, Any], mode: str) -> tuple[str, float, str]:
    parts = _parts(check, item)
    if parts is None:
        status = str(check.get("status", "missing"))
        ratio = _share(list(check.get("items") or [])) if status == "partial" else 0.0
        share = {"pass": 1.0, "partial": _partial(ratio or 0.5, mode)}.get(status, 0.0)
        return status, share, str(check.get("detail", ""))
    if not parts and item.get("only"):
        return "na", 0.0, f"{', '.join(item['only'])} not run"
    if not parts:
        status = str(check.get("status", "missing"))
        return status, 1.0 if status == "pass" else 0.0, str(check.get("detail", ""))
    if not any(part.get("status") in COUNTED for part in parts):
        return "missing", 0.0, "; ".join(f"{part.get('name')}: {part.get('detail')}" for part in parts)
    ratio = _share(parts)
    status = _status_of(ratio)
    failed = [f"{part.get('name')}: {part.get('detail')}" for part in parts if part.get("status") != "pass"]
    detail = "; ".join(failed) if failed else "; ".join(str(part.get("detail", "")) for part in parts)
    return status, {"pass": 1.0, "partial": _partial(ratio, mode)}.get(status, 0.0), detail


def marks_of(checks: dict[str, dict[str, Any]], scoring: dict[str, Any]) -> list[Mark]:
    """checks: check name → {"status", "detail", "items"} for one learner, as the scoreboard resolved them."""
    found = []
    for item in scoring.get("items", []):
        check = checks.get(str(item.get("check")), {"status": "na", "detail": "not part of the track"})
        mode = str(item.get("partial") or scoring.get("partial") or "ratio")
        if check.get("status") in {"na", "missing"}:
            status, share, detail = str(check["status"]), 0.0, str(check.get("detail", ""))
        else:
            status, share, detail = _from_parts(item, check, mode)
        found.append(Mark(key=str(item["key"]), title=str(item.get("title") or item["key"]),
                          short=str(item.get("short") or item.get("title") or item["key"]),
                          category=str(item.get("category") or "good"), status=status, share=share,
                          marks=float(item.get("marks") or 0), detail=detail))
    return found


def saved_marks(saved: list[dict[str, Any]], scoring: dict[str, Any]) -> list[Mark]:
    """Marks given earlier, as they were given, under the titles and categories of the rules as they are now."""
    items = {str(item.get("key")): item for item in scoring.get("items") or []}
    return [Mark(key=mark["key"], title=str(item.get("title") or mark["key"]), short=str(item.get("short") or ""),
                 category=str(item.get("category") or "good"), status=mark["status"], share=float(mark["share"]),
                 marks=float(mark["marks"]), detail=mark["detail"])
            for mark in saved if (item := items.get(mark["key"]))]


def _band(percent: float, scoring: dict[str, Any]) -> str:
    bands = sorted(scoring.get("bands") or [], key=lambda band: -float(band.get("min", 0)))
    return next((str(band.get("title")) for band in bands if percent >= float(band.get("min", 0))), "")


def _required(scoring: dict[str, Any]) -> set[str]:
    return {str(key) for key, value in (scoring.get("categories") or {}).items() if value.get("required")}


def pass_percent(scoring: dict[str, Any]) -> float:
    """The percent of the marks needed to pass; 0 when only the required items decide."""
    return float(scoring.get("pass") or 0)


def pass_text(scoring: dict[str, Any]) -> str:
    """What passing takes. Every scoreboard and report says it with these words."""
    percent, required = pass_percent(scoring), _required(scoring)
    titles = [str(item.get("title") or item["key"]) for item in scoring.get("items") or []
              if str(item.get("category") or "good") in required]
    parts = [f"at least {number(percent)}% of the marks"] if percent else []
    return ", and in full: ".join([*parts, *([", ".join(titles)] if titles else [])]) or "nothing"


def summarize(marks: list[Mark], scoring: dict[str, Any]) -> Summary:
    required, enough = _required(scoring), pass_percent(scoring)
    counted = [mark for mark in marks if mark.counted]
    earned = round(sum(mark.earned for mark in counted), 2)
    # The total is every item's marks (100), as the guideline lists them; an item that does not apply earns 0.
    total = round(sum(mark.marks for mark in marks), 1)
    percent = round(100 * earned / total, 1) if total else 0.0
    needs = [mark.title for mark in counted if mark.category in required and mark.status != "pass"]
    if percent < enough:
        needs.append(f"{number(enough)}% of the marks")
    should = [mark.title for mark in counted if mark.category == "should" and mark.status != "pass"]
    return Summary(earned=earned, total=total, percent=percent, band=_band(percent, scoring), passed=not needs,
                   needs=needs, should=should)


def number(value: float) -> str:
    """At most one decimal: 16.67 → 16.7, 20.0 → 20."""
    return f"{round(value, 1):g}"
