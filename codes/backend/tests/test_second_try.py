"""What a person does after reading the README (.env from its example, the database up) is done before a project is failed.
Docker is never called here: the commands are written down and answered by the test."""

from __future__ import annotations

import base64
import os
import re
import tempfile
import unittest
from collections.abc import Callable
from pathlib import Path
from typing import Any
from unittest import mock

import architecture_check
import causes
import docker_check
import env_files
import second_try
import test_check
from submissions import Entry, Module, entry_of

EXAMPLE = """# copy to .env
export DB_PASSWORD=CHANGE_ME_STRONG_PASSWORD
DATABASE_URL=postgres://shop:CHANGE_ME@db:5432/shop
JWT_KEY="<a long random text>"
STORAGE_PATH=CHANGE_ME_STORAGE_PATH
OWNER_PASSWORD=owner-dev-password
NODE_ENV=production
"""


class FolderTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.root = Path(box.name)
        self.said: list[str] = []
        quiet = mock.patch("builtins.print")
        quiet.start()
        self.addCleanup(quiet.stop)

    def put(self, name: str, text: str = "") -> Path:
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path

    def entry(self, **raw: Any) -> Entry:
        module = Module("sample", "Sample", "", True, {}, {}, self.root)
        given = {"name": "learner-1", "repo": "acme/one", "parts": [{"path": "api", "stack": "node"}, {"path": "e2e", "stack": "node"}], **raw}
        return entry_of(given, module, {"node": "node"}, set())

    def answers(self, *codes: tuple[str, int]) -> Callable[..., tuple[int, str]]:
        """A shell that writes each command down and ends with the first code whose words fit it, once each."""
        left = list(codes)

        def run(command: str, *_: Any, **__: Any) -> tuple[int, str]:
            self.said.append(command)
            found = next((code for code in left if code[0] in command), None)
            if found:
                left.remove(found)
            return (found[1] if found else 0), ""

        return run


class EnvTest(FolderTest):
    def test_the_example_becomes_the_env_and_a_real_one_stays(self) -> None:
        self.assertFalse(env_files.prepare(self.root))
        self.put(".env.example", EXAMPLE)
        self.assertTrue(env_files.prepare(self.root))
        self.assertEqual((self.root / ".env").read_text(encoding="utf-8"), EXAMPLE)
        self.put(".env", "OWN=1\n")
        env_files.prepare(self.root)
        self.assertEqual(env_files.values(self.root), {"OWN": "1"})

    def test_one_value_goes_in_every_open_place(self) -> None:
        self.put(".env", EXAMPLE)
        self.assertEqual(env_files.fill(self.root), ["DB_PASSWORD", "DATABASE_URL", "JWT_KEY"])
        known = env_files.values(self.root)
        self.assertEqual(known["DATABASE_URL"], f"postgres://shop:{known['DB_PASSWORD']}@db:5432/shop")
        self.assertEqual(known["JWT_KEY"], known["DB_PASSWORD"])
        self.assertEqual((known["STORAGE_PATH"], known["OWNER_PASSWORD"]), ("CHANGE_ME_STORAGE_PATH", "owner-dev-password"))
        self.assertNotIn("NODE_ENV", known)
        self.assertEqual(env_files.fill(self.root), [])

    def test_the_value_suits_a_key_and_a_password(self) -> None:
        value = env_files.made_up()
        self.assertEqual(len(base64.b64decode(value)), 32)
        self.assertRegex(value, r"^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])[A-Za-z0-9]+=$")
        self.assertNotEqual(value, env_files.made_up())


class BetterTest(unittest.TestCase):
    def test_nobody_loses_by_a_second_try(self) -> None:
        failed = {"status": "fail", "passed": 0, "failed": 5}
        self.assertEqual(second_try.better(failed, {"status": "pass", "passed": 5, "failed": 0})["status"], "pass")
        self.assertEqual(second_try.better(failed, {"status": "fail", "passed": 3, "failed": 2})["passed"], 3)
        self.assertIs(second_try.better(failed, {"status": "missing"}), failed)
        self.assertIs(second_try.better(failed, {"status": "fail", "passed": None, "failed": 9}), failed)
        same = {"status": "fail", "passed": 0, "failed": 5}
        self.assertIs(second_try.better(failed, same), same)


class TestsAgainTest(FolderTest):
    def check(self, api: list[int], e2e: list[int], *codes: tuple[str, int]) -> tuple[str, str, list[dict[str, Any]]]:
        """Each part's exit codes, one for each time its tests run."""
        self.put("api/package.json", "{}")
        self.put("e2e/playwright.config.ts", "webServer: { command: 'docker compose up -d --wait' }")
        run = self.answers(*codes)
        left = {"api": list(api), "e2e": list(e2e)}

        def shell(command: str, cwd: Path, env: dict[str, str], timeout: float | None) -> tuple[int, str]:
            if command != "try":
                return run(command)
            self.said.append(f"{cwd.name} {env.get('OWNER_PASSWORD', '-')}")
            code = left[cwd.name].pop(0)
            return code, "" if code else "Tests: 2 passed, 2 total"

        stack = {"node": {"install": "get", "test": "try"}}
        with (
            mock.patch.object(test_check, "run_logged", shell),
            mock.patch.object(test_check, "stacks", lambda: stack),
            mock.patch.object(second_try, "_ready_made", lambda _: ["db"]),
        ):
            return test_check.check_test(self.entry(), self.root.resolve())

    def test_a_pass_is_not_tried_again(self) -> None:
        status, _, _ = self.check([0], [0])
        self.assertEqual((status, self.said), ("pass", ["get", "api -", "get", "e2e -"]))

    def test_only_the_part_that_failed_runs_again_with_its_services(self) -> None:
        self.put("compose.yml", "services: {}")
        self.put(".env.example", EXAMPLE)
        status, _, items = self.check([0], [1, 0])
        self.assertEqual(status, "pass")
        self.assertIn("with the project's .env and services", items[1]["detail"])
        after = self.said[4:]
        self.assertIn("up -d --wait", after[0])
        self.assertTrue(after[0].endswith(" db"))
        self.assertTrue(after[1].endswith(" build"))
        self.assertEqual(after[2], "e2e owner-dev-password")
        self.assertIn("down -v", after[3])

    def test_the_services_go_down_after_a_fail_too(self) -> None:
        self.put("compose.yml", "services: {}")
        status, _, items = self.check([0], [1, 1])
        self.assertEqual((status, items[1]["detail"].count("services")), ("partial", 1))
        self.assertIn("down -v", self.said[-1])

    def test_a_database_that_refuses_the_example_gets_a_filled_env(self) -> None:
        self.put("compose.yml", "services: {}")
        self.put(".env.example", EXAMPLE)
        self.check([1, 0], [0], ("up -d --wait", 1))
        self.assertEqual(sum("up -d --wait" in command for command in self.said), 2)
        self.assertNotIn("CHANGE_ME_STRONG", (self.root / ".env").read_text(encoding="utf-8"))

    def test_without_an_env_or_a_compose_file_there_is_nothing_to_try(self) -> None:
        status, _, _ = self.check([1], [0])
        self.assertEqual((status, self.said.count("api -")), ("partial", 1))

    def test_an_install_that_needs_the_database_is_tried_again_with_it(self) -> None:
        self.put("compose.yml", "services: {}")
        status, _, _ = self.check([1, 0], [0], ("get", 1))
        self.assertEqual((status, self.said.count("get"), self.said.count("api -")), ("pass", 3, 2))

    def test_a_failing_makefile_leaves_the_parts_their_own_result(self) -> None:
        self.put(".env.example", EXAMPLE)
        with mock.patch.object(test_check, "_has_target", lambda _, target: target == "test"):
            status, _, items = self.check([0], [1, 1], ("make test", 1), ("make test", 1))
        self.assertEqual((status, [item["path"] for item in items]), ("partial", ["api", "e2e"]))

    def test_no_second_try_starts_when_the_time_is_up(self) -> None:
        self.put(".env.example", EXAMPLE)
        with mock.patch.object(second_try, "LEAST", 1e9):
            status, _, _ = self.check([1], [0])
        self.assertEqual((status, self.said.count("api -")), ("partial", 1))


class StartTest(FolderTest):
    def start(self, *states: str) -> dict[str, Any]:
        """The project's start, with what each `docker compose ps` says about its one service."""
        self.put("compose.yml", "services: {}")
        listings = [f'{{"Service": "api", "State": "{state}", "ExitCode": 1, "Publishers": [{{"PublishedPort": 80}}]}}' for state in states]
        ran = mock.Mock(side_effect=[mock.Mock(stdout=listing) for listing in listings])
        with (
            mock.patch.object(architecture_check, "run_logged", self.answers()),
            mock.patch.object(architecture_check.subprocess, "run", ran),
            mock.patch.object(architecture_check, "_answers", lambda *_: "/"),
        ):
            return architecture_check._compose(self.root / "compose.yml", self.entry(), {})[0]

    def test_a_project_that_starts_as_it_is_stays_as_it_is(self) -> None:
        self.put(".env.example", EXAMPLE)
        self.assertEqual(self.start("running")["detail"], "1 service(s) up; answers on :80/")
        self.assertIn("CHANGE_ME", (self.root / ".env").read_text(encoding="utf-8"))

    def test_one_that_waits_for_its_secrets_starts_with_them(self) -> None:
        self.put(".env.example", EXAMPLE)
        found = self.start("exited", "running")
        self.assertEqual((found["status"], found["detail"][-31:]), ("pass", "; open settings of .env filled in"[-31:]))

    def test_a_project_with_nothing_to_fill_starts_once(self) -> None:
        self.assertEqual(self.start("exited")["status"], "fail")
        self.assertEqual(sum(" up " in command for command in self.said), 1)


class BuildTest(FolderTest):
    def build(self, *codes: tuple[str, int]) -> int:
        run = self.answers(*codes)
        return docker_check._build("docker compose build", lambda command, *_: run(command), self.root, None)[0]

    def test_a_failed_build_gets_a_second_try(self) -> None:
        with mock.patch.dict(os.environ, {"GITHUB_ACTIONS": "true"}):
            self.assertEqual(self.build(("build", 1)), 0)
        self.assertEqual([command.split()[1] for command in self.said], ["compose", "system", "compose"])

    def test_nobodys_own_machine_is_emptied(self) -> None:
        with mock.patch.dict(os.environ, {"GITHUB_ACTIONS": ""}):
            self.assertEqual(self.build(("build", 1), ("build", 1)), 1)
        self.assertFalse(any("prune" in command for command in self.said))

    def test_a_long_or_stopped_build_is_not_tried_again(self) -> None:
        self.assertEqual(self.build(("build", docker_check.TIMED_OUT)), docker_check.TIMED_OUT)
        clock = iter([0.0, docker_check.AGAIN_WITHIN + 1])
        with mock.patch.object(docker_check.time, "monotonic", lambda: next(clock)):
            self.assertEqual(self.build(("build", 1)), 1)
        self.assertEqual(len(self.said), 2)


class CauseTest(unittest.TestCase):
    def test_a_server_that_did_not_answer_is_no_fail(self) -> None:
        with tempfile.TemporaryDirectory() as box, mock.patch("builtins.print"):
            root = Path(box)
            (root / "Dockerfile").write_text("FROM node", encoding="utf-8")
            said = {"code": "ERROR: failed to solve: TLS handshake timeout"}

            def shell(*_: object) -> tuple[int, str]:
                return 1, said["code"]

            entry = entry_of({"name": "learner-1", "repo": "acme/one", "stack": "node"}, Module("s", "S", "", True, {}, {}, root), {"node": "node"}, set())
            self.assertEqual(docker_check.check_docker(entry, root, shell)[0], "missing")
            said["code"] = "#9 2.1 npm error Missing script: \"build\"\n#9 ERROR: exit code: 1"
            status, detail = docker_check.check_docker(entry, root, shell)
            self.assertEqual(status, "fail")
            self.assertIn("package.json has no such script", detail)

    def test_a_trouble_that_was_got_over_is_not_the_reason(self) -> None:
        output = "ECONNRESET, trying again\n" + "fine\n" * 80 + "src/a.ts(1,2): error TS2322: wrong type\n"
        cause = causes.cause_of(output)
        self.assertEqual((cause.why, cause.ours), ("the code does not compile", False))

    def test_a_password_in_an_address_is_not_told(self) -> None:
        self.assertNotIn("hidden", causes.cause_of("error: postgres://shop:hidden@db:5432/shop").text())


class LimitTest(unittest.TestCase):
    def test_the_limits_fit_the_steps_of_the_workflow(self) -> None:
        root = Path(__file__).resolve().parents[3]
        steps = (root / ".github" / "workflows" / "check-all.yml").read_text(encoding="utf-8")
        settings = (root / "config" / "settings.conf").read_text(encoding="utf-8")
        for name, step in (("TEST_ALL_MINUTES", "Unit tests"), ("RUN_ALL_MINUTES", "Architecture and implementation")):
            limit = re.search(rf"name: {step}\n(?:.*\n)??\s+timeout-minutes: (\d+)", steps)
            ours = re.search(rf"^{name}=(\d+)$", settings, re.MULTILINE)
            assert limit and ours
            self.assertLess(int(ours.group(1)), int(limit.group(1)), name)


if __name__ == "__main__":
    unittest.main()
