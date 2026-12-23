"""What the app keeps for itself, by CACHE_STORE: files, one SQLite file, Redis or memory.

The rest of the app asks for a group and a name and never learns which it is. Everything kept here can be made or asked
for again, so a store that breaks costs time and never an answer.
"""

from __future__ import annotations

import importlib
import json
import sqlite3
import threading
import time
from collections.abc import Callable, Mapping
from contextlib import closing
from pathlib import Path
from typing import Final, Protocol

from app.contracts import Json
from app.enums import CacheStore
from app.settings import Settings
from app.support.journal import Journal
from app.support.reading import nothing

log = Journal("store")
SLOW_SECONDS: Final = 0.5
REST_SECONDS: Final = 10.0
"""A store that took long to fail is left alone for so long: it costs one page its time, not each of them."""


class Driver(Protocol):
    """Keeps texts by a group and a name. It may raise anything: `Store` is what the app talks to."""

    def read(self, group: str, name: str) -> str | None: ...

    def write(self, group: str, name: str, text: str, most: int) -> None:
        """`most` above 0 keeps only that many of the group, the newest."""
        ...


class Files:
    """A folder for each group, a file for each name."""

    def __init__(self, folder: Path) -> None:
        self._folder = folder
        self._lock = threading.Lock()

    def read(self, group: str, name: str) -> str | None:
        try:
            return self._path(group, name).read_text(encoding="utf-8")
        except FileNotFoundError:
            return None

    def write(self, group: str, name: str, text: str, most: int) -> None:
        """Beside the old file first, then in its place: nobody meets one half written."""
        path = self._path(group, name)
        fresh = path.with_suffix(".new")
        with self._lock:
            path.parent.mkdir(parents=True, exist_ok=True)
            fresh.write_text(text, encoding="utf-8")
            fresh.replace(path)
            if most:
                for old in sorted(path.parent.glob("*.json"), key=lambda file: file.stat().st_mtime_ns)[:-most]:
                    old.unlink(missing_ok=True)

    def _path(self, group: str, name: str) -> Path:
        return self._folder / group / f"{name}.json"


class Sqlite:
    """One file for everything. Each question opens it anew, because they come from many threads."""

    TABLE: Final = "CREATE TABLE IF NOT EXISTS kept (place TEXT, name TEXT, at REAL, text TEXT, PRIMARY KEY (place, name))"
    PUT: Final = "INSERT OR REPLACE INTO kept (place, name, at, text) VALUES (?, ?, ?, ?)"
    PRUNE: Final = "DELETE FROM kept WHERE place = ? AND name NOT IN (SELECT name FROM kept WHERE place = ? ORDER BY at DESC LIMIT ?)"

    def __init__(self, path: Path) -> None:
        self._path = path

    def read(self, group: str, name: str) -> str | None:
        def ask(base: sqlite3.Connection) -> str | None:
            found = base.execute("SELECT text FROM kept WHERE place = ? AND name = ?", (group, name)).fetchone()
            return str(found[0]) if found else None

        return self._with(ask)

    def write(self, group: str, name: str, text: str, most: int) -> None:
        def put(base: sqlite3.Connection) -> None:
            base.execute(self.PUT, (group, name, time.time(), text))
            if most:
                base.execute(self.PRUNE, (group, group, most))

        self._with(put)

    def _with[Found](self, work: Callable[[sqlite3.Connection], Found]) -> Found:
        try:
            return self._once(work)
        except sqlite3.DatabaseError as error:
            if type(error) is not sqlite3.DatabaseError:
                raise
            log.warn("the store's file was broken and is made again", error, file=self._path.name)
            for end in ("", "-journal"):
                self._path.with_name(self._path.name + end).unlink(missing_ok=True)
            return self._once(work)

    def _once[Found](self, work: Callable[[sqlite3.Connection], Found]) -> Found:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(self._path)) as base, base:
            base.execute(self.TABLE)
            return work(base)


class RedisClient(Protocol):
    """The part of the redis package that is used here."""

    def get(self, name: str) -> object: ...
    def set(self, name: str, value: str) -> object: ...
    def zadd(self, name: str, mapping: Mapping[str, float]) -> object: ...
    def zrange(self, name: str, start: int, end: int) -> list[str]: ...
    def zrem(self, name: str, *values: str) -> object: ...
    def delete(self, *names: str) -> object: ...


class Redis:
    """A key for each name, and for a group that has a limit a sorted set of its keys by age."""

    HERE: Final = "redis://127.0.0.1:6379/0"
    PREFIX: Final = "checker"
    SECONDS: Final = 1.0

    def __init__(self, client: RedisClient) -> None:
        self._client = client

    @classmethod
    def connected(cls, address: str) -> Redis:
        """The package is needed only by whoever chooses this driver. One more try, for a connection the server closed."""
        redis = importlib.import_module("redis")
        again = importlib.import_module("redis.retry").Retry(importlib.import_module("redis.backoff").NoBackoff(), 1)
        limits = {"socket_timeout": cls.SECONDS, "socket_connect_timeout": cls.SECONDS}
        return cls(redis.Redis.from_url(address or cls.HERE, decode_responses=True, retry=again, **limits))

    def read(self, group: str, name: str) -> str | None:
        found = self._client.get(f"{self.PREFIX}:{group}:{name}")
        return found if isinstance(found, str) else None

    def write(self, group: str, name: str, text: str, most: int) -> None:
        key, ages = f"{self.PREFIX}:{group}:{name}", f"{self.PREFIX}-ages:{group}"
        self._client.set(key, text)
        if not most:
            return
        self._client.zadd(ages, {key: time.time()})
        old = self._client.zrange(ages, 0, -most - 1)
        if old:
            self._client.delete(*old)
            self._client.zrem(ages, *old)


class Memory:
    """Gone when the app stops."""

    def __init__(self) -> None:
        self._groups: dict[str, dict[str, str]] = {}
        self._lock = threading.Lock()

    def read(self, group: str, name: str) -> str | None:
        return self._groups.get(group, {}).get(name)

    def write(self, group: str, name: str, text: str, most: int) -> None:
        with self._lock:
            others = {key: value for key, value in self._groups.get(group, {}).items() if key != name}
            self._groups[group] = dict([*others.items(), (name, text)][-most:])


DRIVERS: Final[Mapping[CacheStore, Callable[[Settings], Driver]]] = {
    CacheStore.FILE: lambda settings: Files(settings.cache_dir),
    CacheStore.SQLITE: lambda settings: Sqlite(settings.cache_dir / "kept.sqlite"),
    CacheStore.REDIS: lambda settings: Redis.connected(settings.redis_url),
    CacheStore.MEMORY: lambda _: Memory(),
}


class Store:
    """What was kept, or {} when it is missing, broken or out of reach. Nothing is raised to whoever asks."""

    def __init__(self, key: CacheStore, open_driver: Callable[[], Driver]) -> None:
        self.key = key
        self._open = open_driver
        self._driver: Driver | None = None
        self._lock = threading.Lock()
        self._rests_until = 0.0

    def get(self, group: str, name: str) -> Json:
        try:
            text = self._ask(lambda driver: driver.read(group, name))
            data = {} if text is None else json.loads(text, parse_constant=nothing)
        except Exception as error:
            log.warn("something kept was not read", error, store=self.key.value, group=group)
            return {}
        return data if isinstance(data, dict) else {}

    def put(self, group: str, name: str, data: Json, most: int = 0) -> None:
        text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        try:
            self._ask(lambda driver: driver.write(group, name, text, most))
        except Exception as error:
            log.warn("something was not kept", error, store=self.key.value, group=group)

    def check(self) -> None:
        """Keeps a word and reads it back. Raises what the driver raises."""
        driver, word = self._opened(), '{"kept":true}'
        driver.write("health", "word", word, 0)
        if driver.read("health", "word") != word:
            raise OSError("what was kept did not come back")

    def _ask[Found](self, work: Callable[[Driver], Found]) -> Found:
        began = time.monotonic()
        if began < self._rests_until:
            raise TimeoutError("it did not answer a moment ago")
        try:
            return work(self._opened())
        except Exception:
            ended = time.monotonic()
            self._rests_until = ended + REST_SECONDS if ended - began > SLOW_SECONDS else 0.0
            raise

    def _opened(self) -> Driver:
        """A driver that could not be opened is tried again by the next question."""
        with self._lock:
            if self._driver is None:
                self._driver = self._open()
            return self._driver


def open_store(settings: Settings) -> Store:
    return Store(settings.cache_store, lambda: DRIVERS[settings.cache_store](settings))
