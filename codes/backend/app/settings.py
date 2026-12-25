"""What the environment may change, read once. A wrong value falls back to the default; the log names one that is not among its choices."""

from __future__ import annotations

import os
from collections.abc import Collection, Mapping
from dataclasses import dataclass
from enum import StrEnum
from pathlib import Path
from typing import Final, Self

from app.enums import AlertKind, CacheStore, Lang, LogChannel, LogForm, LogLevel, TrainerDoor, Veil
from app.support.codehost import CodeHost

BACKEND = Path(__file__).resolve().parent.parent
ROOT = BACKEND.parent.parent
DIST = ROOT / "codes" / "frontend" / "dist"
"""The built pages."""
RESOURCES = BACKEND / "resources"
STORAGE = BACKEND / "storage"
NOTHING: Final = "off"
CHOSEN: Final[Mapping[str, Collection[str]]] = {
    "LOG_LEVEL": [*LogLevel],
    "LOG_FORM": [*LogForm],
    "LOG_CHANNEL": [*LogChannel],
    "CACHE_STORE": [*CacheStore],
    "HIDDEN": [*Veil, NOTHING],
    "ALERT_LANG": [*Lang],
    "ALERT_ABOUT": [*AlertKind],
}
TRAINER_HEADER: Final = "X-Checker-Key"
"""What carries the trainer's key. Never a part of an address: those are kept in histories and logs."""
LEAST_KEY: Final = 16
"""Letters of a trainer's key. A shorter one can be guessed, and a header carries plain letters only: such a key opens nothing."""


def _number(env: Mapping[str, str], name: str, default: int, least: int = 1) -> int:
    text = env.get(name, "")
    return max(least, int(text)) if text.isdecimal() else default


def _names(env: Mapping[str, str], name: str) -> tuple[str, ...]:
    return tuple(filter(None, (part.strip().lower() for part in env.get(name, "").split(","))))


def _choices(env: Mapping[str, str], name: str, default: tuple[int, ...]) -> tuple[int, ...]:
    asked = tuple(max(5, int(part)) for part in _names(env, name) if part.isdecimal())
    return asked or default


def _one_of[Choice: StrEnum](env: Mapping[str, str], name: str, default: Choice) -> Choice:
    asked = env.get(name, "").strip().lower()
    return next((one for one in type(default) if one == asked), default)


def _some_of[Choice: StrEnum](env: Mapping[str, str], name: str, default: Choice) -> tuple[Choice, ...]:
    """Several with a comma between, each once."""
    asked = _names(env, name)
    return tuple(one for one in type(default) if one in asked) or (default,)


def _hidden(env: Mapping[str, str]) -> tuple[Veil, ...]:
    """A kind that was written wrong hides too much, never too little."""
    asked = _names(env, "HIDDEN")
    if asked == (NOTHING,):
        return ()
    return tuple(one for one in Veil if one in asked) if asked and set(asked) <= set(Veil) else tuple(Veil)


def _on(env: Mapping[str, str], name: str, default: str = "on") -> bool:
    return (env.get(name, "").strip().lower() or default) not in {"off", "0", "false", "no"}


def _is_key(key: str) -> bool:
    return len(key) >= LEAST_KEY and key.isascii() and key.isprintable() and " " not in key


def misread(env: Mapping[str, str] = os.environ) -> list[str]:
    """The settings that ask for something that is not among their choices, and a key that opens nothing."""
    key = env.get("TRAINER_KEY", "").strip()
    weak = ["TRAINER_KEY"] if key and not _is_key(key) else []
    return [name for name, choices in CHOSEN.items() if not set(_names(env, name)) <= set(choices)] + weak


@dataclass(frozen=True, slots=True)
class Settings:
    host: str
    port: int
    #: the names this site is reached by besides this machine's own, behind a proxy
    allowed_hosts: tuple[str, ...]
    #: the page that lists the API
    api_docs: bool

    log_level: LogLevel
    log_form: LogForm
    #: an answer that takes longer is written to the log as slow
    log_slow_ms: int
    #: every line goes out by each of them
    log_channels: tuple[LogChannel, ...]
    log_file: Path
    #: how many days the older files of the log stay
    log_days: int
    #: host:port, or the path of a socket; empty: this machine
    log_syslog: str

    #: the repos are read by the clock and a new visitor's page looks by itself; off: only when someone asks
    auto_sync: bool

    sync: bool
    #: how long one step of Sync may take
    sync_seconds: int
    #: 0: only when someone presses the button
    sync_minutes: int

    #: seconds before someone may ask again for the newest of every repo
    refresh_seconds: int

    activity: bool
    activity_dir: Path
    activity_minutes: int
    #: how much of the repos' looked-up code and history stays in memory
    repo_cache_bytes: int
    git_seconds: int
    git_retries: int

    #: where the search index and the code host's answers are kept
    cache_store: CacheStore
    #: the folder of a store that keeps files
    cache_dir: Path
    #: may hold a password; empty: this machine
    redis_url: str
    #: with less room left the disk counts as full
    disk_free_bytes: int

    #: what the pages, the files and the browser's tab call this site; empty: the name in site.yml
    app_name: str
    #: what a new reader's pages hide; each reader changes it in the settings
    hidden: tuple[Veil, ...]
    #: what a trainer types to reach the trainer's part. Empty: open on this machine, off on a server
    trainer_key: str
    #: the folder of the trainers' notes
    trainer_dir: Path
    #: a chat's webhook; it is a secret of its own
    alert_url: str
    alert_mail: tuple[str, ...]
    #: smtps://user:password@host:465
    smtp_url: str
    alert_lang: Lang
    alert_about: tuple[AlertKind, ...]
    #: between two looks at what is new
    alert_minutes: int
    #: before a deadline
    alert_hours: int
    code_host: CodeHost
    #: ask the host for runs, pull requests and issues
    code_host_read: bool
    code_host_token: str
    code_host_minutes: int
    code_host_seconds: int
    code_host_retries: int
    #: seconds before the second try; each later one waits twice as long
    code_host_wait: int
    #: questions of the hourly limit left for the readers' own browsers
    code_host_keep: int
    #: seconds between two looks at a run that is going on; at least 60 without a token
    code_host_live: int
    #: how much of the runs' jobs and logs stays in memory
    run_cache_bytes: int
    #: how many of the newest runs, pull requests and issues are read
    code_host_most: int

    #: how the pages ask this app
    page_check_seconds: int
    #: the choices of the page's own timer, in seconds
    page_check_choices: tuple[int, ...]
    page_seconds: int
    page_retries: int
    #: before the first new try; each one after waits twice as long
    page_wait_ms: int

    @classmethod
    def read(cls, env: Mapping[str, str] = os.environ) -> Self:
        host = CodeHost.read(env.get("CODE_HOST", "").strip().lower())
        copies = Path(env.get("ACTIVITY_DIR") or STORAGE / "activity")
        return cls(
            host=env.get("HOST", "127.0.0.1"),
            port=_number(env, "PORT", 8770),
            allowed_hosts=_names(env, "ALLOWED_HOSTS"),
            api_docs=_on(env, "API_DOCS"),
            log_level=_one_of(env, "LOG_LEVEL", LogLevel.INFO),
            log_form=_one_of(env, "LOG_FORM", LogForm.JSON),
            log_slow_ms=_number(env, "LOG_SLOW_MS", 1000),
            log_channels=_some_of(env, "LOG_CHANNEL", LogChannel.STDERR),
            log_file=Path(env.get("LOG_FILE") or STORAGE / "logs" / "site.log"),
            log_days=_number(env, "LOG_DAYS", 7),
            log_syslog=env.get("LOG_SYSLOG", "").strip(),
            auto_sync=_on(env, "AUTO_SYNC", "off"),
            sync=_on(env, "SYNC"),
            sync_seconds=_number(env, "SYNC_SECONDS", 300, least=30),
            sync_minutes=_number(env, "SYNC_MINUTES", 0, least=0),
            refresh_seconds=_number(env, "REFRESH_SECONDS", 60, least=10),
            activity=_on(env, "ACTIVITY"),
            activity_dir=copies,
            activity_minutes=_number(env, "ACTIVITY_MINUTES", 30, least=5),
            repo_cache_bytes=_number(env, "REPO_CACHE_MB", 12) * 1_000_000,
            git_seconds=_number(env, "GIT_SECONDS", 120, least=10),
            git_retries=_number(env, "GIT_RETRIES", 1, least=0),
            cache_store=_one_of(env, "CACHE_STORE", CacheStore.FILE),
            cache_dir=Path(env.get("CACHE_DIR") or copies),
            redis_url=env.get("REDIS_URL", "").strip(),
            disk_free_bytes=_number(env, "DISK_FREE_MB", 200, least=0) * 1_000_000,
            app_name=env.get("APP_NAME", "").strip(),
            hidden=_hidden(env),
            trainer_key=env.get("TRAINER_KEY", "").strip(),
            trainer_dir=Path(env.get("TRAINER_DIR") or copies / "trainer"),
            alert_url=env.get("ALERT_URL", "").strip(),
            alert_mail=_names(env, "ALERT_MAIL"),
            smtp_url=env.get("SMTP_URL", "").strip(),
            alert_lang=_one_of(env, "ALERT_LANG", Lang.EN),
            alert_about=tuple(AlertKind(one) for one in AlertKind if one in _names(env, "ALERT_ABOUT")) or tuple(AlertKind),
            alert_minutes=_number(env, "ALERT_MINUTES", 10),
            alert_hours=_number(env, "ALERT_HOURS", 24),
            code_host=host,
            code_host_read=_on(env, "CODE_HOST_READ") and bool(host.api),
            code_host_token=env.get("CODE_HOST_TOKEN", "").strip(),
            code_host_minutes=_number(env, "CODE_HOST_MINUTES", 360, least=15),
            code_host_seconds=_number(env, "CODE_HOST_SECONDS", 15, least=2),
            code_host_retries=_number(env, "CODE_HOST_RETRIES", 2, least=0),
            code_host_wait=_number(env, "CODE_HOST_WAIT", 2, least=0),
            code_host_keep=_number(env, "CODE_HOST_KEEP", 15, least=0),
            code_host_live=_number(env, "CODE_HOST_LIVE_SECONDS", 15, least=5),
            run_cache_bytes=_number(env, "RUN_CACHE_MB", 6) * 1_000_000,
            code_host_most=min(100, _number(env, "CODE_HOST_MOST", 100, least=10)),
            page_check_seconds=_number(env, "PAGE_CHECK_SECONDS", 30, least=5),
            page_check_choices=_choices(env, "PAGE_CHECK_CHOICES", (30, 60, 300, 900)),
            page_seconds=_number(env, "PAGE_SECONDS", 30, least=5),
            page_retries=_number(env, "PAGE_RETRIES", 2, least=0),
            page_wait_ms=_number(env, "PAGE_WAIT_MS", 400, least=50),
        )

    @property
    def trainer_door(self) -> TrainerDoor:
        """With a key it is always asked for. Without one only a site that answers to no name but this machine's is open."""
        if self.trainer_key:
            return TrainerDoor.KEY if _is_key(self.trainer_key) else TrainerDoor.OFF
        return TrainerDoor.OFF if self.allowed_hosts else TrainerDoor.OPEN
