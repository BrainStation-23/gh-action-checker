"""The API as a list for its own page, made from the app's OpenAPI description and the settings it runs with."""

from __future__ import annotations

from collections.abc import Iterator, Mapping
from enum import Enum
from pathlib import Path
from typing import Any, Final

from app.contracts import Json
from app.enums import HttpMethod, ParamPlace
from app.settings import Settings
from app.support.codehost import CodeHost

SAID: Final = "api.op."
SHOWN: Final[tuple[tuple[str, str], ...]] = (
    ("ALLOWED_HOSTS", "allowed_hosts"),
    ("AUTO_SYNC", "auto_sync"),
    ("REFRESH_SECONDS", "refresh_seconds"),
    ("SYNC", "sync"),
    ("SYNC_SECONDS", "sync_seconds"),
    ("SYNC_MINUTES", "sync_minutes"),
    ("ACTIVITY", "activity"),
    ("ACTIVITY_DIR", "activity_dir"),
    ("ACTIVITY_MINUTES", "activity_minutes"),
    ("REPO_CACHE_MB", "repo_cache_bytes"),
    ("GIT_SECONDS", "git_seconds"),
    ("GIT_RETRIES", "git_retries"),
    ("APP_NAME", "app_name"),
    ("HIDDEN", "hidden"),
    ("TRAINER_KEY", "trainer_key"),
    ("TRAINER_DIR", "trainer_dir"),
    ("ALERT_URL", "alert_url"),
    ("ALERT_MAIL", "alert_mail"),
    ("SMTP_URL", "smtp_url"),
    ("ALERT_LANG", "alert_lang"),
    ("ALERT_ABOUT", "alert_about"),
    ("ALERT_MINUTES", "alert_minutes"),
    ("ALERT_HOURS", "alert_hours"),
    ("CODE_HOST", "code_host"),
    ("CODE_HOST_READ", "code_host_read"),
    ("CODE_HOST_TOKEN", "code_host_token"),
    ("CODE_HOST_MINUTES", "code_host_minutes"),
    ("CODE_HOST_SECONDS", "code_host_seconds"),
    ("CODE_HOST_RETRIES", "code_host_retries"),
    ("CODE_HOST_WAIT", "code_host_wait"),
    ("CODE_HOST_KEEP", "code_host_keep"),
    ("CODE_HOST_MOST", "code_host_most"),
    ("CODE_HOST_LIVE_SECONDS", "code_host_live"),
    ("RUN_CACHE_MB", "run_cache_bytes"),
    ("CACHE_STORE", "cache_store"),
    ("CACHE_DIR", "cache_dir"),
    ("REDIS_URL", "redis_url"),
    ("DISK_FREE_MB", "disk_free_bytes"),
    ("PAGE_CHECK_SECONDS", "page_check_seconds"),
    ("PAGE_CHECK_CHOICES", "page_check_choices"),
    ("PAGE_SECONDS", "page_seconds"),
    ("PAGE_RETRIES", "page_retries"),
    ("PAGE_WAIT_MS", "page_wait_ms"),
    ("API_DOCS", "api_docs"),
    ("LOG_LEVEL", "log_level"),
    ("LOG_FORM", "log_form"),
    ("LOG_SLOW_MS", "log_slow_ms"),
    ("LOG_CHANNEL", "log_channels"),
    ("LOG_FILE", "log_file"),
    ("LOG_DAYS", "log_days"),
    ("LOG_SYSLOG", "log_syslog"),
)
"""An environment name and the setting it fills. The words `env.<name>` say what it does."""


MEGABYTE: Final = 1_000_000


PEOPLE: Final = frozenset({"alert_mail"})
"""Settings that name somebody: the page only says that they are set."""


def _said(settings: Settings, name: str, field: str) -> object:
    if field in PEOPLE:
        return bool(getattr(settings, field))
    value = _plain(getattr(settings, field))
    return value // MEGABYTE if name.endswith("_MB") and isinstance(value, int) else value


def _plain(value: object) -> object:
    """A text only says that it is there: one of them is a secret."""
    if isinstance(value, CodeHost):
        return value.name
    if isinstance(value, Path):
        return value.name
    if isinstance(value, tuple):
        return ", ".join(str(one) for one in value)
    if isinstance(value, Enum):
        return value.value
    return bool(value) if isinstance(value, str) else value


def settings_list(settings: Settings, words: Mapping[str, str]) -> list[Json]:
    usual = Settings.read({})
    return [
        {
            "name": name,
            "value": _said(settings, name, field),
            "usual": _said(usual, name, field),
            "text": words[f"env.{name}"],
        }
        for name, field in SHOWN
    ]


def endpoints(schema: Json, words: Mapping[str, str]) -> list[Json]:
    return [
        _endpoint(method, path, about, words)
        for path, methods in schema["paths"].items()
        for method, about in methods.items()
        if method.upper() in HttpMethod
    ]


def _endpoint(method: str, path: str, about: Json, words: Mapping[str, str]) -> Json:
    key = about["operationId"]
    return {
        "key": key,
        "tag": about["tags"][0],
        "method": method.upper(),
        "path": path,
        "title": words[f"{SAID}{key}"],
        "text": words[f"{SAID}{key}.text"],
        "example": words.get(f"{SAID}{key}.example"),
        "params": [_param(one, words) for one in about.get("parameters", [])],
        "answers": [[code, words[f"api.code.{code}"]] for code in _codes(about["responses"])],
    }


def _codes(responses: Mapping[str, Any]) -> Iterator[str]:
    yield from sorted(responses)


def _param(one: Json, words: Mapping[str, str]) -> Json:
    shape = one.get("schema", {})
    return {
        "name": one["name"],
        "place": ParamPlace(one["in"]).value,
        "needed": one.get("required", False),
        "text": words[f"api.in.{one['name']}"],
        "usual": shape.get("default"),
        "values": shape.get("enum", []),
    }
