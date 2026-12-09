"""Settings: config/settings.conf, then GitHub repo Variables (VARS_JSON), then the process environment, then one
submission's `env:`. Later wins. Every key must exist in settings.conf, so a typo is reported, not ignored."""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULTS = ROOT / "config" / "settings.conf"


class Settings(dict[str, str]):
    def items_of(self, key: str) -> list[str]:
        return [item.strip() for item in self.get(key, "").split(",") if item.strip()]

    def number(self, key: str) -> float:
        try:
            return float(self.get(key, "0") or 0)
        except ValueError:
            return 0.0

    def switch(self, key: str) -> bool:
        return self.get(key, "").strip().lower() in {"1", "true", "yes", "on"}


def parse_env(text: str) -> dict[str, str]:
    values: dict[str, str] = {}
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip()
    return values


def load(overrides: dict[str, object] | None = None) -> tuple[Settings, list[str]]:
    """Returns the settings and the names of overrides that match no known setting."""
    settings = Settings(parse_env(DEFAULTS.read_text(encoding="utf-8")))
    unknown: list[str] = []
    github_vars = json.loads(os.environ.get("VARS_JSON") or "{}")
    for layer in (github_vars, {key: os.environ[key] for key in settings if key in os.environ}, overrides or {}):
        for key, value in layer.items():
            if key in settings:
                settings[key] = str(value)
            elif layer is overrides:
                unknown.append(key)
    return settings, unknown
