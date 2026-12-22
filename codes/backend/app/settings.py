"""What the environment may change, read once. A wrong value falls back to the default."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Self

BACKEND = Path(__file__).resolve().parent.parent
ROOT = BACKEND.parent.parent
RESOURCES = BACKEND / "resources"


def _number(env: Mapping[str, str], name: str, default: int, least: int = 1) -> int:
    text = env.get(name, "")
    return max(least, int(text)) if text.isdigit() else default


@dataclass(frozen=True, slots=True)
class Settings:
    host: str
    port: int
    sync: bool
    activity: bool
    activity_dir: Path
    activity_minutes: int
    git_seconds: int

    @classmethod
    def read(cls, env: Mapping[str, str] = os.environ) -> Self:
        return cls(
            host=env.get("HOST", "127.0.0.1"),
            port=_number(env, "PORT", 8770),
            sync=env.get("SYNC", "on") != "off",
            activity=env.get("ACTIVITY", "on") != "off",
            activity_dir=Path(env.get("ACTIVITY_DIR") or BACKEND / "storage" / "activity"),
            activity_minutes=_number(env, "ACTIVITY_MINUTES", 30, least=5),
            git_seconds=_number(env, "GIT_SECONDS", 120, least=10),
        )
