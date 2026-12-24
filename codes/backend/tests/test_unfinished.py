"""A check that never ends: what the others found is kept, and lint goes by the linters that were done. And a check that
ends well without having looked at the work: no test, no answer, a command that does not fit the project."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any
from unittest import mock

import architecture_check
import checks
import compose_files
import docker_check
import part_runs
import python_app
import scan_tools
import stack_commands
import test_check
import test_report
from test_lock import DAY, LockTest
from test_second_try import FolderTest

MORNING = f"{DAY}T09:00:00+06:00"
HUNG = {"status": "missing", "detail": "timed out", "commit": "abc1234"}


class UnfinishedTest(LockTest):
    def setUp(self) -> None:
        super().setUp()
        self.repo.commit(MORNING)
        self.write(f"lock: {DAY}")

    def test_the_other_checks_keep_what_they_found(self) -> None:
        self.board(self.plan(), {**self.checked("fail"), "lint": HUNG})
        self.board(self.plan(), {**self.checked(), "lint": HUNG})
        self.assertEqual({name: one["status"] for name, one in self.saved()["checks"].items()}, {"aidlc": "pass", "security": "pass", "lint": "missing"})
        self.write(f"lock: {DAY}", "    recheck: [lint]")
        item = self.plan()
        self.assertEqual(item["checks"], ["lint"])
        row = self.board(item, {"lint": HUNG})
        self.assertEqual((row["checks"]["aidlc"]["status"], self.saved()["checks"]["aidlc"]["status"]), ("pass", "pass"))

    def test_the_check_itself_keeps_what_it_found_on_the_same_commit(self) -> None:
        self.board(self.plan(), self.checked())
        self.board(self.plan(force=True), {"aidlc": self.checked("fail")["aidlc"], "lint": HUNG})
        self.assertEqual({name: one["status"] for name, one in self.saved()["checks"].items()}, {"aidlc": "fail", "security": "pass", "lint": "pass"})

    def test_the_page_shows_what_is_saved(self) -> None:
        before = self.board(self.plan(), self.checked())
        after = self.board(self.plan(force=True), {**self.checked(), "lint": HUNG})
        self.assertEqual((after["checks"]["lint"]["status"], after["percent"]), ("pass", before["percent"]))

    def test_a_targeted_run_on_another_commit_keeps_nothing_of_the_old_one(self) -> None:
        self.board(self.plan(), self.checked())
        self.write(f"lock: {DAY}", "    recheck: [lint]")
        row = self.board(self.plan(), {"lint": {**HUNG, "commit": "def5678"}})
        self.assertEqual((row["checks"]["lint"]["status"], self.saved()["checks"]["lint"]["status"]), ("missing", "missing"))

    def test_a_part_without_a_result_is_not_final(self) -> None:
        parts = [{"name": "secrets", "status": "pass"}, {"name": "trivy", "status": "missing"}]
        self.board(self.plan(), {**self.checked(), "security": {**self.checked()["security"], "status": "partial", "items": parts}})
        self.assertEqual((self.saved()["fingerprint"], self.plan()["fresh"]), ("", "true"))

    def test_what_it_found_on_another_commit_is_gone(self) -> None:
        self.write()
        self.board(self.plan(), self.checked())
        newest = self.repo.commit(f"{DAY}T10:00:00+06:00")
        self.board(self.plan(), {name: {**one, "commit": "def5678"} for name, one in {**self.checked(), "lint": HUNG}.items()})
        self.assertEqual((self.saved()["head"], self.saved()["checks"]["lint"]["status"]), (newest, "missing"))

    def test_the_next_run_checks_everything_again(self) -> None:
        self.board(self.plan(), {**self.checked(), "lint": HUNG})
        self.assertEqual((self.saved()["fingerprint"], self.plan()["fresh"], self.plan()["checks"]), ("", "true", []))
        self.board(self.plan(), self.checked())
        self.assertEqual((bool(self.saved()["fingerprint"]), self.plan()["fresh"]), (True, "false"))


class StoppedLintTest(LockTest):
    def setUp(self) -> None:
        super().setUp()
        self.write()
        self.work = self.root / "work"
        self.work.mkdir()

    def lint(self, *logs: str) -> tuple[str, str, list[scan_tools.Item]]:
        def hang(command: str, cwd: Path, timeout: float | None = None) -> int:
            if command.startswith("docker rm"):
                return 0
            folder = self.work / scan_tools.REPORT_DIR / "linters_logs"
            folder.mkdir(parents=True)
            for name in logs:
                (folder / f"{name}.log").write_text("Results of a linter\n\nstyles.css: error: unknown rule\n", encoding="utf-8")
            return 124

        return scan_tools.check_lint(self.entry(), self.work, hang)

    def test_the_linters_that_were_done_count(self) -> None:
        status, detail, items = self.lint("SUCCESS-JSON_JSONLINT", "WARNING-YAML_V8R", "SUCCESS-MARKDOWN_MARKDOWNLINT", "ERROR-CSS_STYLELINT", "SUCCESS-YAML_YAMLLINT")
        self.assertEqual((status, [item["name"] for item in items if item["status"] == "fail"]), ("partial", ["CSS_STYLELINT"]))
        self.assertIn("4/5 linter(s) clean", detail)
        self.assertIn("re-run it; errors in CSS_STYLELINT", detail)
        self.assertEqual(items[-1]["status"], "missing")

    def test_a_run_that_was_stopped_never_gets_full_marks(self) -> None:
        self.assertEqual(self.lint(*(f"SUCCESS-LINTER_{number}" for number in range(6)))[0], "partial")

    def test_hardly_any_done_is_no_result(self) -> None:
        self.assertEqual(self.lint("SUCCESS-JSON_JSONLINT", "SUCCESS-YAML_YAMLLINT")[0], "missing")

    def test_a_report_that_came_with_the_repo_is_no_result(self) -> None:
        folder = self.work / scan_tools.REPORT_DIR / "linters_logs"
        folder.mkdir(parents=True)
        for number in range(9):
            (folder / f"SUCCESS-LINTER_{number}.log").touch()
        self.assertEqual(self.lint("SUCCESS-JSON_JSONLINT")[0], "missing")


KARMA = "@angular-devkit/build-angular:karma"
VITEST = "@angular/build:unit-test"
A_TEST_PROJECT = '<Project><PackageReference Include="Microsoft.NET.Test.Sdk" /></Project>'
WITH_REPORT = '--collect:"XPlat Code Coverage"'


class CommandTest(FolderTest):
    """The {words} of config/stacks.yml."""

    def fitted(self, word: str, part: str = ".") -> str:
        return stack_commands.fitted(f"{{{word}}}", self.root / part, self.root)

    def package(self, script: str, *names: str) -> None:
        self.put("package.json", json.dumps({"scripts": {"test": script}, "devDependencies": dict.fromkeys(names, "1")}))

    def test_angular_gets_the_options_its_builder_knows(self) -> None:
        for builder, package, command in (
            (KARMA, "karma-coverage", "npx ng test --watch=false --browsers=ChromeHeadless --code-coverage"),
            (VITEST, "@vitest/coverage-v8", "npx ng test --watch=false --coverage"),
            (VITEST, "vitest", "npx ng test --watch=false"),
            ("@acme/other:run", "jest", "npm test -- --watch=false"),
        ):
            self.package("ng test", package)
            self.put("angular.json", json.dumps({"projects": {"web": {"architect": {"test": {"builder": builder}}}}}))
            self.assertEqual(self.fitted("angular_test"), command)

    def test_only_a_script_that_takes_it_gets_coverage(self) -> None:
        for script, packages, takes in (
            ("jest", [], True), ("vitest run", ["@vitest/coverage-v8"], True), ("vitest run", [], False),
            ("vitest run --coverage", ["@vitest/coverage-v8"], False), ("tsc && node --test", [], False), ("mocha", [], False),
        ):
            self.package(script, *packages)
            self.assertEqual(stack_commands.fitted("npm test {npm_coverage}", self.root, self.root), "npm test -- --coverage" if takes else "npm test")

    def test_the_solution_above_holds_the_tests(self) -> None:
        self.put("api/Shop.Api.csproj", "<Project />")
        self.assertEqual(self.fitted("dotnet_test", "api"), f"dotnet test {WITH_REPORT}")
        self.put("tests/Shop.Tests/Shop.Tests.csproj", A_TEST_PROJECT.replace("/></P", '/><ProjectReference Include="..\\..\\api\\Shop.Api.csproj" /></P'))
        beside = f"--results-directory TestResults {WITH_REPORT}"
        self.assertEqual(self.fitted("dotnet_test", "api"), f"dotnet test ../tests/Shop.Tests/Shop.Tests.csproj {beside}")
        self.put("Shop.slnx", '<Solution><Project Path="tests\\Shop.Tests\\Shop.Tests.csproj" /></Solution>')
        self.assertEqual(self.fitted("dotnet_test", "api"), f"dotnet test ../Shop.slnx {beside}")
        self.put("global.json", '{"test": {"runner": "Microsoft.Testing.Platform"}}')
        self.assertEqual(self.fitted("dotnet_test", "api"), "dotnet test --solution ../Shop.slnx")

    def test_tests_inside_the_part_need_no_name(self) -> None:
        self.put("api/tests/Shop.Tests.csproj", A_TEST_PROJECT)
        self.put("api/Shop.sln", 'Project("{1}") = "Shop.Tests", "tests\\Shop.Tests.csproj", "{2}"')
        self.assertEqual(self.fitted("dotnet_test", "api"), f"dotnet test {WITH_REPORT}")

    def test_a_word_nobody_knows_stays(self) -> None:
        self.assertEqual(stack_commands.fitted('serve --port "${PORT}"', self.root, self.root), 'serve --port "${PORT}"')


class PythonAppTest(FolderTest):
    def test_the_app_is_found_where_it_lies(self) -> None:
        uvicorn = '--host 127.0.0.1 --port "$PORT"'
        for name, text, command in (
            ("main.py", "from fastapi import FastAPI\napp = FastAPI()\n", f"python -m uvicorn main:app {uvicorn}"),
            ("app/main.py", "from app.api import router\ndef create_app() -> FastAPI:\n    app = FastAPI()\n    return app\napp = create_app()\n",
             f"python -m uvicorn app.main:app {uvicorn}"),
            ("src/shop/main.py", "from shop.db import engine\nservice: FastAPI = FastAPI()\n", f"python -m uvicorn shop.main:service --app-dir src {uvicorn}"),
            ("shop/web.py", "def create_app():\n    app = Starlette()\n    return app\n", f"python -m uvicorn web:create_app --app-dir shop --factory {uvicorn}"),
            ("app.py", "from flask import Flask\napp = Flask(__name__)\n", 'python -m flask --app app:app run --port "$PORT"'),
            ("manage.py", "import django\n", 'python manage.py runserver "127.0.0.1:$PORT" --noreload'),
        ):
            with self.subTest(name=name):
                files = [self.put(name, text), self.put("app/api.py"), self.put("src/shop/db.py")]
                self.assertEqual(python_app.serve(self.root), command)
                for path in files:
                    path.unlink()

    def test_a_folder_without_an_app_says_so(self) -> None:
        self.put("tests/test_app.py", "app = FastAPI()\n")
        self.put("broken.py", "def (:\n")
        self.assertIn("no FastAPI, Flask or Django app", python_app.serve(self.root))


class NoTestTest(FolderTest):
    def run_unit(self, test: str) -> test_check.Item:
        return test_check.run_unit(test_check.Unit("api", "node", self.root.resolve(), "true", test), self.root.resolve(), dict(os.environ), 20)

    def test_a_command_that_ends_well_without_a_test_is_no_pass(self) -> None:
        for command, why in (("true", "no test was counted"), ("echo 'Tests: 2 skipped, 2 total'", "every test was skipped"),
                             ("echo 'Tests: 1 failed, 4 passed, 5 total'", "1 test(s) failed, though")):
            item = self.run_unit(command)
            self.assertEqual(item["status"], "fail")
            self.assertIn(why, item["detail"])

    def test_a_server_that_did_not_answer_is_no_failed_test(self) -> None:
        self.assertEqual(self.run_unit("echo 'npm error EAI_AGAIN'; exit 1")["status"], "missing")
        self.assertEqual(self.run_unit("echo 'Tests: 1 failed, 1 total'; echo ECONNRESET; exit 1")["status"], "fail")

    def test_a_stack_without_tests_is_left_out(self) -> None:
        self.put("api/a.js")
        self.put("web/index.html")
        entry = self.entry(parts=[{"path": "api", "stack": "node"}, {"path": "web", "stack": "node"}])
        entry.parts[1]["stack"] = "static"
        known = {"node": {"test": "echo 'Tests: 2 passed, 2 total'"}, "static": {}}
        with mock.patch.object(test_check, "stacks", lambda: known):
            status, detail, items = test_check.check_test(entry, self.root.resolve())
            entry.parts.pop(0)
            alone = test_check.check_test(entry, self.root.resolve())
        self.assertEqual((status, [item["status"] for item in items], alone[0]), ("pass", ["pass", "na"], "na"))
        self.assertIn("1/1 part(s) passed", detail)

    def test_a_folder_named_test_is_no_target(self) -> None:
        self.put("Makefile", "test:\n\techo fine\n")
        self.assertTrue(test_check._has_target(self.root, "test"))
        (self.root / "test").mkdir()
        self.assertFalse(test_check._has_target(self.root, "test"))

    def test_the_summaries_of_more_tools_are_read(self) -> None:
        for output, text in (
            ("Ran 6 tests in 0.1s\n\nFAILED (failures=1, skipped=2)\n", "3 passed, 1 failed, 2 skipped"),
            ("\n  12 passing (30ms)\n  2 failing\n", "12 passed, 2 failed, 0 skipped"),
            ("  Tests:    1 failed, 5 passed (10 assertions)\n", "5 passed, 1 failed, 0 skipped"),
            (" 5 pass\n 0 fail\nRan 5 tests across 1 file.\n", "5 passed, 0 failed, 0 skipped"),
            ("Test run summary: Passed!\n  total: 5\n  failed: 0\n  succeeded: 5\n  skipped: 0\n", "5 passed, 0 failed, 0 skipped"),
            ("Chrome: Executed 5 of 5 (2 FAILED) (0.05 secs)\n", "3 passed, 2 failed, 0 skipped"),
            ("Executed 0 tests, with 0 failures\nTest run with 5 tests in 2 suites passed after 0.003 seconds.\n", "5 passed, 0 failed, 0 skipped"),
        ):
            counts = test_report.counts_of(output, self.root, 0)
            self.assertEqual(counts.text() if counts else "", text)
        self.assertIsNone(test_report.counts_of("ok  \tacme/api\t0.4s [no tests to run]\n", self.root, 0))


HELPERS = "services:\n  db: { image: postgres }\n  mail: { image: axllent/mailpit, ports: ['8025:8025'] }\n"
PROJECT = "services:\n  db: { image: postgres }\n  api: { build: ./api, environment: { A: '${TOKEN_SECONDS}', B: '${ISSUER}' } }\n  web: { build: ./web }\n"


class AnswerTest(FolderTest):
    def start(self, services: dict[str, int], up: set[int]) -> dict[str, Any]:
        """The start of a project whose services publish these ports, of which some answer."""
        rows = [{"Service": name, "State": "running", "Publishers": [{"PublishedPort": port}] if port else []} for name, port in services.items()]
        listing = mock.Mock(return_value=mock.Mock(stdout="\n".join(json.dumps(row) for row in rows)))
        with (
            mock.patch.object(architecture_check, "run_logged", self.answers()),
            mock.patch.object(architecture_check.subprocess, "run", listing),
            mock.patch.object(architecture_check, "_answers", lambda port, *_: "/" if port in up else ""),
            mock.patch.dict(os.environ, {"RUN_WAIT_SECONDS": "0"}),
        ):
            return architecture_check._compose(self.root / "compose.yml", self.entry(), {})[0]

    def test_each_service_of_the_project_must_answer(self) -> None:
        self.put("compose.yml", PROJECT)
        self.assertEqual(self.start({"db": 5432, "api": 3001, "web": 3000}, {3000, 3001})["status"], "pass")
        found = self.start({"db": 5432, "api": 3001, "web": 3000}, {3000})
        self.assertEqual(found["status"], "fail")
        self.assertIn("api did not answer on :3001", found["detail"])

    def test_a_mail_tool_does_not_answer_for_the_project(self) -> None:
        self.put("compose.yml", PROJECT + "  mail: { image: axllent/mailpit }\n")
        self.assertIn("no service of the project publishes a port", self.start({"api": 0, "web": 0, "mail": 8025}, {8025})["detail"])
        self.put("compose.yml", PROJECT + "  door: { image: 'nginx:alpine' }\n")
        self.assertEqual(self.start({"api": 0, "web": 0, "door": 80}, {80})["status"], "pass")

    def test_a_setting_left_empty_is_filled_last(self) -> None:
        self.put("compose.yml", PROJECT)
        self.put(".env", "TOKEN_SECONDS=\nISSUER=\nOTHER=\n")
        self.assertEqual(self.start({"api": 3001}, set())["status"], "fail")
        self.assertEqual((self.root / ".env").read_text(encoding="utf-8"), "TOKEN_SECONDS=3600\nISSUER=app\nOTHER=\n")

    def test_a_file_with_helpers_only_leaves_the_parts_to_start(self) -> None:
        self.put("compose.yml", HELPERS)
        given = mock.Mock(return_value=[])
        with mock.patch.object(architecture_check, "each_part", given):
            architecture_check._runs(self.entry(), self.root, {})
        self.assertEqual(given.call_args.args[-1], self.root / "compose.yml")

    def test_what_is_the_projects_own(self) -> None:
        path = self.put("compose.yml", HELPERS + "  api: { image: node, volumes: ['./api:/app'] }\n")
        self.put("api/server.js")
        self.assertEqual((compose_files.ready_made(path), compose_files.only_ready_made(path)), ({"db", "mail"}, False))
        self.put("compose.yml", HELPERS + "  api: { build: ., profiles: [app] }\n")
        self.assertTrue(compose_files.only_ready_made(path))

    def test_the_file_at_the_top_comes_first(self) -> None:
        top, deep = self.put("docker-compose.yml", PROJECT), self.put("api/docker-compose.yml", HELPERS)
        self.assertEqual(docker_check.find(self.root)[0], [top, deep])

    def test_helpers_alone_are_no_docker_project(self) -> None:
        self.put("compose.yml", HELPERS)
        self.assertEqual(docker_check.check_docker(self.entry(), self.root, self.answers())[0], "na")
        self.put("api/Dockerfile", "FROM node")
        self.assertEqual(docker_check.check_docker(self.entry(), self.root, self.answers()), ("pass", "dockerized: api/Dockerfile build"))

    def test_a_part_starts_again_with_its_env(self) -> None:
        self.put("api/.env.example", "NAME=shop\n")
        seen: list[str] = []

        def serve(_job: object, name: str, _command: str, _folder: Path, env: dict[str, str], _port: int) -> dict[str, Any]:
            seen.append(env.get("NAME", ""))
            return part_runs.item_of(name, bool(seen[-1]), "tried")

        with mock.patch.object(part_runs, "_serve", serve), mock.patch.object(part_runs, "run_logged", self.answers()):
            items = part_runs.each_part(self.entry(parts=[{"path": "api", "stack": "node"}]), self.root, {"node": {"run": "go"}}, {}, None)
        self.assertEqual((seen, items[0]["status"], items[0]["detail"]), (["", "shop"], "pass", "tried; with its .env"))


class BrokenToolTest(FolderTest):
    def complexity(self, code: int, output: str) -> str:
        with mock.patch.object(checks, "shell", lambda *_, **__: 0), mock.patch.object(checks, "capture", lambda _: (code, output)):
            return checks.check_complexity(self.entry())[0]

    def test_a_tool_that_broke_down_is_no_clean_code(self) -> None:
        self.assertEqual((self.complexity(1, ""), self.complexity(0, ""), self.complexity(1, "./a.ts:1: warning: go has 1")), ("missing", "pass", "pass"))

    def test_other_repos_that_are_not_there_are_no_missing_work(self) -> None:
        (self.root / ".git").mkdir()
        with mock.patch.object(checks, "WORK", self.root), mock.patch.dict(os.environ, {"SOURCES": '[{"folder": "web", "repo": "acme/web"}]'}):
            self.assertFalse(checks.ready(self.entry()))
            (self.root / ".git" / checks.SOURCES_READY).touch()
            self.assertTrue(checks.ready(self.entry()))
