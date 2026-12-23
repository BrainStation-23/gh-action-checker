"""Is it up: what each address looks at, what it says, and what it never says."""

from __future__ import annotations

import tempfile
import unittest
from collections.abc import Callable, Sequence
from pathlib import Path

from asking import ask
from fastapi import FastAPI

from app.api_upkeep import add_upkeep
from app.enums import Lang, SitePart
from app.modules.activity.git import git_version
from app.routes import Routes
from app.settings import Settings
from app.support.answers import words
from app.support.health import Found, Health, Probe, disk


def site(probes: Sequence[Probe]) -> FastAPI:
    app = FastAPI()
    add_upkeep(Routes(app, words(Lang.EN)), Settings.read({"SYNC": "off"}), probes, None)
    return app


def never() -> Found:
    raise AssertionError("nobody asked for this part")


def refuses() -> Found:
    raise ConnectionError("redis://:not-a-real-password@db:6379 refused")


class AddressesTest(unittest.TestCase):
    def test_every_part_says_how_it_is_and_how_long_it_took(self) -> None:
        status, headers, found = ask(site([Probe(SitePart.PAGES, True, lambda: Found(True)), Probe(SitePart.STORE, False, lambda: Found(True, "file"))]), "/api/health")
        self.assertEqual((status, found["ok"], headers["cache-control"]), (200, True, "no-store"))
        self.assertEqual([set(check) for check in found["checks"]], [{"part", "needed", "up", "ms", "said"}] * 2)
        self.assertEqual([(check["part"], check["said"]) for check in found["checks"]], [("pages", ""), ("store", "file")])

    def test_only_a_part_the_pages_need_makes_it_unwell(self) -> None:
        for needed, status in ((False, 200), (True, 503)):
            app = site([Probe(SitePart.DISK, needed, lambda: Found(False, "0.1 GB"))])
            with self.subTest(needed=needed):
                self.assertEqual([ask(app, f"/api/health{end}")[0] for end in ("", "/ready", "/live")], [status, status, 200])

    def test_ready_looks_at_what_is_needed_only_and_live_at_nothing(self) -> None:
        self.assertEqual(ask(site([Probe(SitePart.FILES, True, never)]), "/api/health/live")[2], {"ok": True})
        found = ask(site([Probe(SitePart.FILES, True, lambda: Found(True)), Probe(SitePart.STORE, False, never)]), "/api/health/ready")[2]
        self.assertEqual([check["part"] for check in found["checks"]], ["files"])


class HealthTest(unittest.TestCase):
    def test_an_error_is_told_by_its_kind_only(self) -> None:
        check = Health([Probe(SitePart.STORE, False, refuses)])()["checks"][0]
        self.assertEqual((check["up"], check["said"]), (False, "ConnectionError"))

    def test_the_log_hears_of_a_change_once(self) -> None:
        looks: list[Callable[[], Found]] = [refuses, refuses, lambda: Found(True), lambda: Found(True), lambda: Found(False, "0.1 GB")]
        left = iter(looks)
        health = Health([Probe(SitePart.STORE, False, lambda: next(left)())])
        with self.assertLogs("health", "INFO") as told:
            for _ in looks:
                health()
        self.assertEqual([record.levelname for record in told.records], ["ERROR", "INFO", "WARNING"])

    def test_a_disk_is_full_before_the_last_byte(self) -> None:
        with tempfile.TemporaryDirectory() as box:
            place = Path(box) / "not" / "there" / "yet"
            self.assertTrue(disk(place, 1).up)
            self.assertFalse(disk(place, 10**18).up)
            self.assertRegex(disk(place, 1).said, r"^\d+\.\d GB$")

    def test_git_says_its_version(self) -> None:
        self.assertRegex(git_version(), r"^\d+\.\d+")


if __name__ == "__main__":
    unittest.main()
