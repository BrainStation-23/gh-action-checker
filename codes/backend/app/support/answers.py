"""Replies made once and kept, and texts replaced by their translation."""

from __future__ import annotations

import gzip
import hashlib
import json
from pathlib import Path
from typing import Any

from app.contracts import Answer, Json


def read_json(path: Path) -> Json:
    data = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}
    return data if isinstance(data, dict) else {}


def pack(data: Any) -> Answer:
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    return Answer(f'"{hashlib.sha1(body, usedforsecurity=False).hexdigest()[:20]}"', body, gzip.compress(body, 6))


def translate[Value](value: Value, words: dict[str, str]) -> Value:
    return _translated(value, words)  # type: ignore[no-any-return]


def _translated(value: Any, words: dict[str, str]) -> Any:
    if isinstance(value, str):
        return words.get(value.strip(), value)
    if isinstance(value, list):
        return [_translated(item, words) for item in value]
    if isinstance(value, dict):
        return {key: _translated(item, words) for key, item in value.items()}
    return value
