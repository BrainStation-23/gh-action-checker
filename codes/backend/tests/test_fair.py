"""The checker's own shortcomings cost nobody marks: settings, counts, installs and shells."""

from __future__ import annotations

import json
import os
import re
import shlex
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

import config
import env_files
import rules
import scan_tools
import scoring
import submissions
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
        (self.root / name).parent.mkdir(parents=True, exist_ok=True)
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

    def test_one_tool_that_ran_twice_is_added_up(self) -> None:
        self.assertEqual(self.text("Tests: 4 passed, 4 total\nmore\nTests: 1 failed, 6 passed, 7 total\n"), "10 passed, 1 failed, 0 skipped")
        self.assertEqual(self.text("=== 3 passed, 1 skipped in 0.4s ===\n5 passed in 1.2s\n"), "8 passed, 0 failed, 1 skipped")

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


class ScanTest(FolderTest):
    def entry(self) -> submissions.Entry:
        module = submissions.Module("acme", "Acme", "", True, {}, {}, self.root)
        given = {"name": "Learner One", "repo": "acme/app", "stack": "node"}
        return submissions.entry_of(given, module, submissions.aliases(submissions.stacks()), set())

    def security(self, **found: list[str]) -> dict[str, str]:
        """The state of each tool, when Trivy and Semgrep say that the images of these Dockerfiles run as root."""
        wrong = [{"ID": "DS-0002", "Title": "Image user should not be 'root'"}]
        trivy = {"Results": [{"Target": path, "Misconfigurations": wrong} for path in found.get("trivy", [])]}
        rows = [{"check_id": "dockerfile.security.missing-user.missing-user", "path": f"/src/{path}"} for path in found.get("semgrep", [])]

        def scan(command: str, cwd: Path) -> int:
            out = Path(shlex.split(command)[4].removesuffix(":/out"))
            (out / "trivy.json").write_text(json.dumps(trivy), encoding="utf-8")
            (out / "semgrep.json").write_text(json.dumps({"results": rows}), encoding="utf-8")
            tool = next((name for name in ("trivy", "semgrep") if name in found and f"/out/{name}.json" in command), "")
            return rules.found_code(tool) if tool else 0

        return {item["name"]: item["status"] for item in scan_tools.check_security(self.entry(), self.root, scan)[2]}

    def test_an_image_that_runs_as_root_is_counted_once(self) -> None:
        self.put("api/Dockerfile", "FROM node:24 AS build\nUSER node\nFROM node:24\n")
        self.assertEqual(self.security(trivy=["api/Dockerfile"], semgrep=["api/Dockerfile"]), {"gitleaks": "pass", "trivy": "fail", "semgrep": "pass"})
        self.assertEqual(self.security(semgrep=["api/Dockerfile"])["semgrep"], "fail")

    def test_an_image_that_does_not_run_as_root_is_no_fault(self) -> None:
        self.put("web/Dockerfile", "FROM node:24 AS build\nFROM nginxinc/nginx-unprivileged:1.30\n")
        self.put("api/Dockerfile", "FROM node:24 AS base\nUSER node\nFROM base AS test\nUSER root\nFROM base AS runtime\n")
        self.put("e2e/Dockerfile", "FROM mcr.microsoft.com/playwright\n")
        files = ["web/Dockerfile", "api/Dockerfile", "e2e/Dockerfile"]
        self.assertEqual(self.security(trivy=files, semgrep=files), {"gitleaks": "pass", "trivy": "pass", "semgrep": "pass"})

    def test_root_written_last_is_root(self) -> None:
        self.put("Dockerfile", "FROM nginxinc/nginx-unprivileged\nUSER 0:0\n")
        self.assertEqual(self.security(trivy=["Dockerfile"])["trivy"], "fail")

    def test_a_find_that_cannot_be_read_still_fails(self) -> None:
        self.assertEqual(self.security(trivy=[])["trivy"], "fail")

    def test_a_linter_image_that_did_not_start_is_no_fail(self) -> None:
        status, detail, _ = scan_tools.check_lint(self.entry(), self.root, lambda *_, **__: 125)
        self.assertEqual((status, detail), ("missing", "MegaLinter did not finish (exit 125); re-run it"))

    def test_a_secret_in_a_second_repo_counts_as_a_secret(self) -> None:
        secrets, others = {"only": ["gitleaks"]}, {"except": ["gitleaks"]}
        self.assertEqual([scoring.is_picked(item, "gitleaks (web)") for item in (secrets, others)], [True, False])
        self.assertEqual([scoring.is_picked(item, "trivy") for item in (secrets, others)], [False, True])

    def test_lint_reads_what_a_person_wrote(self) -> None:
        left_out = re.compile(config.load()[0]["LINT_EXCLUDE"])
        made = ("web/package-lock.json", "api/Migrations/20261213145712_First.cs", "api/Migrations/AppDbContextModelSnapshot.cs",
                "app/jobs/migrations/0001_initial.py", "api/prisma/migrations/2026_init/migration.sql", "api/Properties/launchSettings.json",
                "web/.vscode/tasks.json", "app/static/lib/alpine.min.js", "web/src/api/schema.d.ts", "web/dist/app.js", ".claude/a.md")
        self.assertEqual([path for path in made if not left_out.search(path)], [])
        written = ("web/package.json", "api/migrations/001_first.sql", "docs/api/openapi.yaml", "web/src/builder/bin.ts", "README.md",
                   ".github/workflows/ci.yml", "api/src/db/migrate.ts", "web/src/distance.css")
        self.assertEqual([path for path in written if left_out.search(path)], [])

    def test_every_option_for_one_linter_can_be_read(self) -> None:
        patterns = {name: re.compile(value) for name, value in rules.lint_options().items() if name.endswith("_EXCLUDE")}
        self.assertTrue(patterns["YAML_YAMLLINT_FILTER_REGEX_EXCLUDE"].search("docs/api/openapi.yaml"))
        self.assertFalse(patterns["YAML_YAMLLINT_FILTER_REGEX_EXCLUDE"].search("docker-compose.yml"))
        self.assertFalse(patterns["HTML_HTMLHINT_FILTER_REGEX_EXCLUDE"].search("web/src/index.html"))


if __name__ == "__main__":
    unittest.main()
