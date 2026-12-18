"""config/rules.yml: the rules the checks read that are neither settings nor tied to one stack."""

from __future__ import annotations

import re
from functools import cache
from typing import Any

import yaml

from config import ROOT

PATH = ROOT / "config" / "rules.yml"


@cache
def load() -> dict[str, Any]:
    data = yaml.safe_load(PATH.read_text(encoding="utf-8")) if PATH.is_file() else None
    return data if isinstance(data, dict) else {}


def skip_folders(check: str) -> set[str]:
    return {str(name) for name in (load().get("skip_folders") or {}).get(check) or []}


def code_extensions() -> set[str]:
    return {str(ending).lower() for ending in load().get("code_extensions") or []}


def layers(given: Any = None) -> dict[str, re.Pattern[str]]:
    """Layer name → whole-name pattern; given (a stack's own layers:) wins over the default."""
    found = given if isinstance(given, dict) else (load().get("architecture") or {}).get("layers") or {}
    return {str(name): re.compile(rf"^(?:{pattern})$", re.IGNORECASE) for name, pattern in found.items()}


def toolchains() -> dict[str, str]:
    return {str(tool): str(key) for tool, key in (load().get("toolchains") or {}).items()}


def mixed_flavor(flavors: set[str]) -> str:
    for rule in load().get("lint_mixed_flavors") or []:
        if set(map(str, rule.get("flavors") or [])) == flavors:
            return str(rule.get("image") or "")
    return ""


def found_code(tool: str) -> int:
    return int((load().get("security_found_codes") or {}).get(tool, 1))
