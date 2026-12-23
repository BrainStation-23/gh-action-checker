"""The checker's own shortcomings cost nobody marks: settings, counts, installs and shells."""

from __future__ import annotations

import os
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

import env_files
import test_check
import test_report


class FolderTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.root = Path(box.name).resolve()
        quiet = mock.patch("builtins.print")
        quiet.start()
        self.addCleanup(quiet.stop)

    def put(self, name: str, text: str) -> None:
        (self.root / name).write_text(text, encoding="utf-8")


class SettingTest(FolderTest):
    def test_a_secret_left_empty_is_filled_and_an_open_place_is_not(self) -> None:
        self.put("compose.yml", "environment: { A: ${DB_USER:?set it}, B: ${SITE_URL:?set it} }")
        self.put(".env", "DB_PASSWORD=\nDB_USER=\nSITE_URL=\nNOTE=\nJWT_SECRET=mine\n")
        self.assertEqual(env_files.fill(self.root), ["DB_PASSWORD", "DB_USER"])
        found = env_files.values(self.root)
        self.assertEqual((found["DB_USER"], found["SITE_URL"], found["NOTE"], found["JWT_SECRET"]), ("app", "", "", "mine"))
        self.assertGreater(len(found["DB_PASSWORD"]), 30)


class CountTest(FolderTest):
    def text(self, output: str) -> str:
        counts = test_report.counts_of(output, self.root, 0)
        return counts.text() if counts else ""

    def test_two_tools_in_one_command_are_added_up(self) -> None:
        output = "FAIL src/a.test.ts\nTests:       1 failed, 4 passed, 5 total\n\x1b[2m      Tests \x1b[22m \x1b[32m3 passed\x1b[39m (3)\n"
        self.assertEqual(self.text(output), "7 passed, 1 failed, 0 skipped")

    def test_nodes_own_runner_is_read(self) -> None:
        self.assertEqual(self.text("ok 1 - adds\nℹ tests 6\nℹ pass 5\nℹ fail 0\nℹ skipped 1\n# pass 2\n"), "7 passed, 0 failed, 1 skipped")

    def test_go_packages_are_still_read(self) -> None:
        self.assertEqual(self.text("ok  \tacme/api\t0.4s\nok  \tacme/web\t(cached)\nFAIL\tacme/job\t0.1s\n"), "2 passed, 1 failed, 0 skipped")


class InstallTest(FolderTest):
    def run_unit(self, install: str, test: str, **settings: str) -> test_check.Item:
        unit = test_check.Unit("api", "node", self.root, install, test)
        return test_check.run_unit(unit, self.root, {**os.environ, **settings}, 20)

    def test_tests_that_pass_without_the_install_count(self) -> None:
        item = self.run_unit("false", "echo 'Tests: 3 passed, 3 total'")
        self.assertEqual((item["status"], item["passed"]), ("pass", 3))

    def test_a_failed_install_keeps_its_reason(self) -> None:
        item = self.run_unit("echo 'npm error Missing script: \"setup\"'; exit 1", "false")
        self.assertEqual((item["status"], item["step"]), ("fail", "install"))
        self.assertIn("package.json has no such script", item["detail"])

    def test_an_install_that_never_ends_leaves_time_for_the_tests(self) -> None:
        start = time.monotonic()
        item = self.run_unit("sleep 30", "echo 'Tests: 1 failed, 3 passed, 4 total'; false", INSTALL_TIMEOUT_MINUTES="0.01")
        self.assertEqual((item["status"], item["passed"]), ("fail", 3))
        self.assertLess(time.monotonic() - start, 10)

    def test_no_counted_test_is_no_pass(self) -> None:
        self.assertEqual(test_check._with_tests({"status": "pass", "passed": None})["status"], "fail")
        self.assertEqual(test_check._with_tests({"status": "pass", "passed": 2})["status"], "pass")


class ShellTest(FolderTest):
    def test_a_makefile_for_another_machines_shell_runs_with_bash(self) -> None:
        self.put("Makefile", "SHELL := C:/Windows/System32/cmd.exe\n\ntest:\n\t@echo fine\n")
        self.assertEqual(test_check._make(self.root), "make SHELL=/bin/bash")
        self.assertTrue(test_check._has_target(self.root, "test"))
        self.put("Makefile", "SHELL := /bin/bash\n\ntest:\n\t@echo fine\n")
        self.assertEqual(test_check._make(self.root), "make")


if __name__ == "__main__":
    unittest.main()
