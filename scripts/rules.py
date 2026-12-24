"""config/rules.yml: the rules the checks read that are neither settings nor tied to one stack."""

from __future__ import annotations

import re
from dataclasses import dataclass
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


def codeql_files(language: str) -> set[str]:
    return {str(ending).lower() for ending in (load().get("codeql_files") or {}).get(language) or []}


def _aidlc(name: str) -> Any:
    return (load().get("aidlc") or {}).get(name)


def other_names(document: str) -> set[str]:
    """The other usual names of one of the starter's documents."""
    return {str(name) for name in (_aidlc("other_names") or {}).get(document) or []}


def one_file_each() -> set[str]:
    return {str(name) for name in _aidlc("one_file_each") or []}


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


def lint_options() -> dict[str, str]:
    """MegaLinter's own variables for a single linter."""
    return {str(name): str(value) for name, value in (load().get("lint_options") or {}).items()}


def rootless_images() -> re.Pattern[str]:
    return re.compile(str(load().get("rootless_images") or r"(?!)"), re.IGNORECASE)


def found_code(tool: str) -> int:
    return int((load().get("security_found_codes") or {}).get(tool, 1))


@dataclass(frozen=True)
class Sign:
    pattern: re.Pattern[str]
    why: str
    ours: bool


@cache
def causes() -> tuple[Sign, ...]:
    """The signs of a known trouble in a command's output, the surest first."""
    return tuple(Sign(re.compile(str(one["sign"]), re.IGNORECASE), str(one["why"]), bool(one.get("ours")))
                 for one in load().get("causes") or [])
