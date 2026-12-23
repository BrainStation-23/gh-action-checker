"""What the app keeps for itself: every driver does the same, and a broken one costs nobody an answer."""

from __future__ import annotations

import sys
import tempfile
import time
import types
import unittest
from collections.abc import Callable, Iterator, Mapping
from functools import partial
from pathlib import Path
from unittest import mock

from app.enums import CacheStore
from app.settings import Settings
from app.support.stores import DRIVERS, Driver, Files, Memory, Redis, Sqlite, Store, open_store


class FakeRedis:
    """The few commands that are used, answering as the real one does."""

    def __init__(self) -> None:
        self.texts: dict[str, str] = {}
        self.sets: dict[str, dict[str, float]] = {}

    def get(self, name: str) -> object:
        return self.texts.get(name)

    def set(self, name: str, value: str) -> object:
        self.texts[name] = value
        return True

    def zadd(self, name: str, mapping: Mapping[str, float]) -> object:
        self.sets.setdefault(name, {}).update(mapping)
        return len(mapping)

    def zrange(self, name: str, start: int, end: int) -> list[str]:
        ranked = sorted(self.sets.get(name, {}).items(), key=lambda pair: (pair[1], pair[0]))
        return [key for key, _ in ranked[start : end + 1 or None]]

    def zrem(self, name: str, *values: str) -> object:
        return [self.sets[name].pop(value) for value in values]

    def delete(self, *names: str) -> object:
        return [self.texts.pop(name) for name in names]


class Dead:
    """A server that went away. What it says holds a secret."""

    def read(self, group: str, name: str) -> str | None:
        raise ConnectionError("redis://:not-a-real-password@db:6379 refused")

    def write(self, group: str, name: str, text: str, most: int) -> None:
        raise ConnectionError("redis://:not-a-real-password@db:6379 refused")


class DriversTest(unittest.TestCase):
    """The same questions to each driver."""

    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.folder = Path(box.name)
        server = FakeRedis()
        self.opens: dict[CacheStore, Callable[[], Driver]] = {
            CacheStore.FILE: lambda: Files(self.folder / "files"),
            CacheStore.SQLITE: lambda: Sqlite(self.folder / "one" / "kept.sqlite"),
            CacheStore.REDIS: lambda: Redis(server),
            CacheStore.MEMORY: Memory,
        }

    def stores(self) -> Iterator[Store]:
        for key, opens in self.opens.items():
            with self.subTest(key.value):
                yield Store(key, opens)

    def test_every_driver_there_is_is_tried_here(self) -> None:
        self.assertEqual((set(self.opens), set(DRIVERS)), (set(CacheStore), set(CacheStore)))

    def test_gives_back_what_was_kept_and_only_under_its_name(self) -> None:
        for store in self.stores():
            store.put("host/runs", "acme__one.7", {"said": "ছুটি", "none": None})
            self.assertEqual(store.get("host/runs", "acme__one.7"), {"said": "ছুটি", "none": None})
            self.assertEqual((store.get("host", "acme__one.7"), store.get("host/runs", "acme__one.8")), ({}, {}))
            store.put("host/runs", "acme__one.7", {"said": "new"})
            self.assertEqual(store.get("host/runs", "acme__one.7"), {"said": "new"})

    def test_a_limit_keeps_the_newest_of_its_group(self) -> None:
        for store in self.stores():
            store.put("other", "0", {"n": 0})
            for name in ("0", "1", "2", "0", "3"):
                store.put("runs", name, {"n": name}, most=3)
                time.sleep(0.002)
            self.assertEqual([name for name in "0123" if store.get("runs", name)], ["0", "2", "3"])
            self.assertTrue(store.get("other", "0"))

    def test_a_restart_finds_it_again(self) -> None:
        for store in self.stores():
            store.put("search", "en", {"mark": "one"})
            found = Store(store.key, self.opens[store.key]).get("search", "en")
            self.assertEqual(found, {} if store.key is CacheStore.MEMORY else {"mark": "one"})

    def test_what_is_half_written_or_no_list_of_names_is_as_good_as_nothing(self) -> None:
        for key, opens in self.opens.items():
            driver = opens()
            store = Store(key, partial(lambda one: one, driver))
            for text, found in (("", {}), ('{"a": 1', {}), ("[1, 2]", {}), ('{"a": NaN, "b": 2}', {"a": None, "b": 2})):
                with self.subTest(f"{key.value} {text}"):
                    driver.write("search", "en", text, 0)
                    self.assertEqual(store.get("search", "en"), found)

    def test_a_check_keeps_and_reads(self) -> None:
        for store in self.stores():
            store.check()

    def test_a_broken_sqlite_file_is_made_again(self) -> None:
        path = self.folder / "one" / "kept.sqlite"
        store = Store(CacheStore.SQLITE, self.opens[CacheStore.SQLITE])
        store.put("search", "en", {"mark": "one"})
        path.write_bytes(b"not a database" * 100)
        with self.assertLogs("store", "WARNING"):
            self.assertEqual(store.get("search", "en"), {})
        store.put("search", "en", {"mark": "two"})
        self.assertEqual(store.get("search", "en"), {"mark": "two"})


class Hangs(Memory):
    def __init__(self) -> None:
        super().__init__()
        self.asked: list[str] = []

    def read(self, group: str, name: str) -> str | None:
        self.asked.append(name)
        raise TimeoutError("no answer")


class StoreTest(unittest.TestCase):
    def test_a_store_that_does_not_answer_is_told_in_the_log_only(self) -> None:
        store = Store(CacheStore.REDIS, Dead)
        with self.assertLogs("store", "WARNING") as told:
            self.assertEqual(store.get("search", "en"), {})
            store.put("search", "en", {"mark": "one"})
        self.assertEqual(len(told.records), 2)
        self.assertRaises(ConnectionError, store.check)

    def test_one_that_could_not_be_opened_is_tried_again(self) -> None:
        opened: list[Driver] = []

        def opens() -> Driver:
            if not opened:
                opened.append(Memory())
                raise ModuleNotFoundError("redis")
            return opened[0]

        store = Store(CacheStore.REDIS, opens)
        with self.assertLogs("store", "WARNING"):
            store.put("search", "en", {"mark": "one"})
        store.put("search", "en", {"mark": "two"})
        self.assertEqual(store.get("search", "en"), {"mark": "two"})

    def test_one_that_hangs_costs_its_time_once(self) -> None:
        for rest, asked in ((60.0, ["en"]), (0.0, ["en", "bn"])):
            hangs = Hangs()
            store = Store(CacheStore.REDIS, partial(lambda one: one, hangs))
            slow, rests = mock.patch("app.support.stores.SLOW_SECONDS", -1.0), mock.patch("app.support.stores.REST_SECONDS", rest)
            with self.subTest(rest), slow, rests, self.assertLogs("store", "WARNING") as told:
                self.assertEqual([store.get("search", name) for name in ("en", "bn")], [{}, {}])
                self.assertEqual((hangs.asked, len(told.records)), (asked, 2))

    def test_the_environment_chooses(self) -> None:
        for name, key in (("", CacheStore.FILE), ("SQLite", CacheStore.SQLITE), ("redis", CacheStore.REDIS), ("memory", CacheStore.MEMORY), ("nowhere", CacheStore.FILE)):
            with self.subTest(name):
                self.assertEqual(open_store(Settings.read({"CACHE_STORE": name})).key, key)

    def test_kept_files_stay_where_they_were(self) -> None:
        settings = Settings.read({"ACTIVITY_DIR": "/data/activity"})
        self.assertEqual((settings.cache_dir, Settings.read({"CACHE_DIR": "/data/kept"}).cache_dir), (Path("/data/activity"), Path("/data/kept")))

    def test_the_redis_package_is_asked_with_short_waits(self) -> None:
        server, asked = FakeRedis(), []

        def from_url(address: str, **limits: object) -> FakeRedis:
            asked.append((address, limits))
            return server

        redis = types.ModuleType("redis")
        setattr(redis, "Redis", types.SimpleNamespace(from_url=from_url))
        retry, backoff = types.ModuleType("redis.retry"), types.ModuleType("redis.backoff")
        setattr(retry, "Retry", lambda wait, tries: tries)
        setattr(backoff, "NoBackoff", lambda: None)
        with mock.patch.dict(sys.modules, {"redis": redis, "redis.retry": retry, "redis.backoff": backoff}):
            store = open_store(Settings.read({"CACHE_STORE": "redis", "REDIS_URL": "redis://db:6379/1"}))
            store.put("search", "en", {"mark": "one"})
        self.assertEqual(store.get("search", "en"), {"mark": "one"})
        self.assertEqual(asked, [("redis://db:6379/1", {"decode_responses": True, "retry": 1, "socket_timeout": 1.0, "socket_connect_timeout": 1.0})])


if __name__ == "__main__":
    unittest.main()
