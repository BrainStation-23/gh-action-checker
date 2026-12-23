"""A schema read off an example. test_api.py keeps the examples true, so the schema is true with them."""

from __future__ import annotations

import re
from collections.abc import Sequence
from typing import Any, Final

from app.contracts import Json

NAMES: Final = {str: "string", bool: "boolean", int: "integer", float: "number"}
MAP_KEY: Final = re.compile(r"learner-\d+|\d+|[0-9a-f]{7,40}|[\w./-]*[./][\w./-]*")
"""A key that names a thing of the data, not a field: a learner, a number, a commit, a file."""


def shape_of(value: Any) -> Json:
    return _shape([value])


def _shape(values: Sequence[Any]) -> Json:
    """One schema that fits every value."""
    dicts = [value for value in values if isinstance(value, dict)]
    lists = [value for value in values if isinstance(value, list)]
    plain = sorted({NAMES[type(value)] for value in values if type(value) in NAMES})
    kinds = [*(["object"] if dicts else []), *(["array"] if lists else []), *plain, *(["null"] if None in values else [])]
    found: Json = {}
    if kinds:
        found["type"] = kinds[0] if len(kinds) == 1 else kinds
    if dicts:
        found.update(_object(dicts))
    if lists:
        inside = [item for value in lists for item in value]
        found["items"] = _shape(inside) if inside else {}
    return found


def _object(dicts: Sequence[Json]) -> Json:
    keys = list(dict.fromkeys(key for one in dicts for key in one))
    if keys and all(MAP_KEY.fullmatch(key) for key in keys):
        return {"additionalProperties": _shape([value for one in dicts for value in one.values()])}
    return {"properties": {key: _shape([one[key] for one in dicts if key in one]) for key in keys}}
