"""The lock date: which commit is checked, and what a later push can change. The repos are made here: no network."""

from __future__ import annotations

import contextlib
import io
import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from typing import Any
from unittest import mock

import checks
import matrix
import scan_tools
import scoreboard
import state
import submissions
from app.modules.activity.git import GitCopy
from app.modules.activity.reader import RepoReader
from app.modules.site.saved import lend_reader
from app.support.locks import Locks
from submissions import Entry, find_entry, lock_of, read_entries

READS = submissions._yaml  # the checker's own reader: the app lends it another one
ZONE = "+06:00"
DAY = "2026-03-10"
LEARNER = "sample--learner-1"
WHO = {f"GIT_{role}_{part}": value for role in ("AUTHOR", "COMMITTER") for part, value in (("NAME", "learner-1"), ("EMAIL", "learner-1@example.com"))}
MODULE = "title: Sample\nprojects:\n  project-1: { title: One }\n"


class Repo:
    """A repo on a code host that is a folder."""

    def __init__(self, host: Path, name: str = "acme/one") -> None:
        self.path = host / f"{name}.git"
        self.path.mkdir(parents=True)
        self.git("init", "--quiet", "--initial-branch=main")
        self.git("config", "uploadpack.allowFilter", "true")
        self.git("config", "uploadpack.allowAnySHA1InWant", "true")

    def git(self, *words: str, at: str = "") -> str:
        dates = {"GIT_AUTHOR_DATE": at, "GIT_COMMITTER_DATE": at} if at else {}
        done = subprocess.run(["git", *words], cwd=self.path, env={**os.environ, **WHO, **dates}, check=True, capture_output=True, text=True)
        return done.stdout.strip()

    def commit(self, at: str, path: str = "notes.md") -> str:
        (self.path / path).write_text(f"{at}\n", encoding="utf-8")
        self.git("add", "-A")
        self.git("commit", "--quiet", "-m", f"docs: {at}", at=at)
        return self.git("rev-parse", "HEAD")


class LockTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.root = Path(box.name)
        self.host = self.root / "host"
        self.module = self.root / "modules" / "sample"
        self.module.mkdir(parents=True)
        self.repo = Repo(self.host)
        env = {
            "GIT_CONFIG_GLOBAL": os.devnull,
            "GIT_CONFIG_COUNT": "1",
            "GIT_CONFIG_KEY_0": f"url.file://{self.host}/.insteadOf",
            "GIT_CONFIG_VALUE_0": "https://github.com/",
        }
        for patch in (mock.patch.object(submissions, "MODULES", self.root / "modules"), mock.patch.object(submissions, "_yaml", READS), mock.patch.dict(os.environ, env)):
            patch.start()
            self.addCleanup(patch.stop)

    def write(self, module: str = "", learner: str = "") -> None:
        (self.module / "module.yml").write_text(f"{MODULE}{module}\n", encoding="utf-8")
        entry = "submissions:\n  - name: learner-1\n    repo: acme/one\n    project: project-1\n    track: design\n"
        (self.module / "submissions.yml").write_text(f"{entry}{learner}\n", encoding="utf-8")

    def entry(self) -> Entry:
        found = find_entry(LEARNER)
        assert found is not None
        return found

    def plan(self, *, force: bool = False) -> dict[str, Any]:
        return matrix.plan(read_entries(), force)[LEARNER]

    def board(self, item: dict[str, Any], written: dict[str, dict[str, str]] | None = None) -> dict[str, Any]:
        """Builds the scoreboard after a run: `written` is what its jobs left. Gives the learner's row of the site's data."""
        folder = self.root / "written"
        shutil.rmtree(folder, ignore_errors=True)
        for name, result in (written or {}).items():
            (folder / LEARNER).mkdir(parents=True, exist_ok=True)
            (folder / LEARNER / f"{name}.json").write_text(json.dumps(result), encoding="utf-8")
        env = {"FRESH": json.dumps([LEARNER] if item["fresh"] == "true" else []), "PLAN_STATE": json.dumps({LEARNER: item})}
        with mock.patch.dict(os.environ, env), contextlib.redirect_stdout(io.StringIO()):
            scoreboard.build_module(submissions.read_modules()[0], read_entries(), folder, self.root, full=True)
        rows = json.loads((self.module / "site.json").read_text(encoding="utf-8"))["learners"]
        return dict(rows[0]) if rows else {}

    def checked(self, status: str = "pass") -> dict[str, dict[str, str]]:
        return {name: {"status": status, "detail": "looked at", "commit": "abc1234"} for name in ("aidlc", "lint", "security")}

    def saved(self) -> dict[str, Any]:
        return state.load(self.entry())


class DateTest(LockTest):
    def test_a_day_counts_to_its_end_in_the_zone(self) -> None:
        self.assertEqual(lock_of(DAY, ZONE), ("2026-03-10T23:59:59+06:00", ""))
        self.assertEqual(lock_of("2026-03-10T17:00:00+02:00", ZONE)[0], "2026-03-10T17:00:00+02:00")
        self.assertEqual(lock_of("2026-03-10 17:00Z", ZONE)[0], "2026-03-10T17:00:00+00:00")
        self.assertEqual(lock_of("2026-03-10 17:00", ZONE)[0], "2026-03-10T17:00:00+06:00")
        self.assertEqual((lock_of(None, ZONE), lock_of("", "nowhere")), (("", ""), ("", "")))

    def test_a_learners_own_lock_wins(self) -> None:
        self.write(f"lock: {DAY}")
        self.assertEqual(self.entry().lock, "2026-03-10T23:59:59+06:00")
        self.write(f"lock: {DAY}", "    lock: 2026-03-12")
        self.assertEqual(self.entry().lock, "2026-03-12T23:59:59+06:00")
        self.write()
        self.assertEqual(self.entry().lock, "")

    def test_a_value_that_is_no_date_is_that_entrys_mistake(self) -> None:
        for value in ("soon", "2026-02-30", "true", "20260310", "2026-03-10T17:00+6"):
            self.write(f"lock: {DAY}", f"    lock: {value}")
            self.assertIn("is not a day", " ".join(self.entry().errors), value)
        self.assertIn("LOCK_ZONE", lock_of(DAY, "Dhaka")[1])

    def test_a_wrong_module_lock_stops_the_run(self) -> None:
        self.write("lock: 2026-02-30")
        said = io.StringIO()
        with contextlib.redirect_stdout(said):
            self.assertEqual(matrix.main(), 1)
        self.assertIn("modules/sample/module.yml: lock '2026-02-30' is not a day", said.getvalue())


class PlanTest(LockTest):
    def test_the_last_commit_of_the_day_is_checked(self) -> None:
        self.repo.commit("2026-03-10T09:00:00+06:00")
        last = self.repo.commit("2026-03-10T23:59:59+06:00")
        self.repo.commit("2026-03-11T00:00:00+06:00")
        self.write(f"lock: {DAY}")
        item = self.plan()
        self.assertEqual((item["fresh"], item["run_head"]), ("true", last))

    def test_the_zone_decides_where_the_day_ends(self) -> None:
        early = self.repo.commit("2026-03-10T17:00:00+00:00")
        late = self.repo.commit("2026-03-10T19:00:00+00:00")
        self.write(f"lock: {DAY}")
        self.assertEqual(self.plan()["run_head"], early)
        self.write(f'env: {{ LOCK_ZONE: "+00:00" }}\nlock: {DAY}')
        self.assertEqual(self.plan()["run_head"], late)

    def test_before_the_lock_the_newest_commit_is_checked(self) -> None:
        self.repo.commit("2026-03-10T09:00:00+06:00")
        newest = self.repo.commit("2026-03-12T09:00:00+06:00")
        self.write("lock: 2999-01-01")
        item = self.plan()
        self.assertEqual((item["fresh"], item["run_head"], item["lock"]), ("true", newest, ""))

    def test_a_module_that_is_off_is_not_checked_but_gets_the_present_marks(self) -> None:
        self.write()
        self.repo.commit(f"{DAY}T10:00:00{ZONE}")
        before = self.board(self.plan(), self.checked())
        self.write("active: false\nscoring: { items: [{ key: lint, marks: 40 }] }")
        results = sorted((self.module / "results").iterdir())
        env = {"FRESH": "[]", "PLAN_STATE": "{}", "MODULE": "", "ONLY": ""}
        with (
            mock.patch.dict(os.environ, env),
            mock.patch.object(scoreboard.site_data, "write_site"),
            contextlib.redirect_stdout(io.StringIO()),
        ):
            scoreboard.main(["", str(self.root / "none"), str(self.root)])
        after = json.loads((self.module / "site.json").read_text(encoding="utf-8"))["learners"][0]
        self.assertEqual(after["checks"], before["checks"])
        self.assertNotEqual(after["total"], before["total"])
        self.assertEqual(sorted((self.module / "results").iterdir()), results)

    def test_a_later_push_keeps_the_saved_result(self) -> None:
        last = self.repo.commit("2026-03-10T09:00:00+06:00")
        self.write(f"lock: {DAY}")
        self.board(self.plan(), self.checked())
        self.repo.commit("2026-03-15T09:00:00+06:00")
        self.assertEqual((self.plan()["fresh"], self.plan()["head"]), ("false", last))
        self.repo.commit("2026-03-10T10:00:00+06:00")
        self.assertEqual((self.plan()["fresh"], self.plan()["head"]), ("false", last))
        forced = self.plan(force=True)
        self.assertEqual((forced["fresh"], forced["run_head"]), ("true", last))
        shutil.rmtree(self.repo.path)
        self.assertEqual(self.plan()["fresh"], "false")

    def test_a_branch_rewritten_after_the_lock_keeps_the_checked_commit(self) -> None:
        self.repo.commit("2026-03-09T09:00:00+06:00")
        self.write()
        last = self.repo.commit("2026-03-10T09:00:00+06:00")
        self.board(self.plan(), self.checked())
        self.repo.git("reset", "--hard", "--quiet", "HEAD~1")
        self.repo.commit("2026-03-15T09:00:00+06:00")
        self.write(f"lock: {DAY}")
        self.assertEqual((self.plan()["fresh"], self.plan()["head"]), ("false", last))

    def test_a_lock_on_the_checked_commit_starts_no_check(self) -> None:
        self.repo.commit("2026-03-10T09:00:00+06:00")
        self.write()
        self.board(self.plan(), self.checked())
        self.assertNotIn("lock", self.saved())
        self.write(f"lock: {DAY}")
        item = self.plan()
        self.assertEqual(item["fresh"], "false")
        row = self.board(item)
        self.assertEqual(row["checks"]["lint"]["status"], "pass")
        self.assertEqual(self.saved()["lock"], "2026-03-10T23:59:59+06:00 acme/one@")

    def test_a_change_of_the_checker_moves_no_locked_mark(self) -> None:
        self.repo.commit("2026-03-10T09:00:00+06:00")
        self.write()
        self.board(self.plan(), self.checked())
        with mock.patch.object(state, "checker_hash", return_value="another"):
            self.assertEqual(self.plan()["fresh"], "true")
            self.write(f"lock: {DAY}")
            item = self.plan()
            self.assertEqual((item["fresh"], item["fingerprint"]), ("false", self.saved()["fingerprint"]))
            self.assertEqual(self.board(item)["checks"]["lint"]["status"], "pass")
            self.assertEqual(self.plan(force=True)["fresh"], "true")
            self.write(f"lock: {DAY}", "    env: { MIN_COVERAGE: 10 }")
            self.assertEqual(self.plan()["fresh"], "true")
            self.write(f"lock: {DAY}", "    recheck: [lint]")
            self.assertEqual((self.plan()["fresh"], self.plan()["checks"]), ("true", ["lint"]))

    def test_a_result_saved_before_the_lock_was_known_stays(self) -> None:
        self.repo.commit("2026-03-10T09:00:00+06:00")
        self.write()
        self.board(self.plan(), self.checked())
        path = state.path_of(self.entry())
        path.write_text(json.dumps({key: value for key, value in self.saved().items() if key != "asked"}), encoding="utf-8")
        self.write(f"lock: {DAY}")
        with mock.patch.object(state, "checker_hash", return_value="another"):
            self.assertEqual(self.plan()["fresh"], "false")
        path.write_text(json.dumps({**self.saved(), "fingerprint": ""}), encoding="utf-8")
        self.assertEqual(self.plan()["fresh"], "true")

    def test_a_branch_merged_after_the_lock_does_not_count(self) -> None:
        self.repo.commit("2026-03-10T08:00:00+06:00")
        self.repo.git("branch", "side")
        last = self.repo.commit("2026-03-10T09:00:00+06:00")
        self.repo.git("checkout", "--quiet", "side")
        self.repo.git("commit", "--quiet", "--allow-empty", "-m", "feat: side", at="2026-03-10T10:00:00+06:00")
        self.repo.git("checkout", "--quiet", "main")
        self.repo.git("merge", "--quiet", "--no-ff", "-m", "merge", "side", at="2026-03-12T10:00:00+06:00")
        self.write(f"lock: {DAY}")
        self.assertEqual(self.plan()["run_head"], last)

    def test_one_learner_that_breaks_the_look_up_stops_nobody(self) -> None:
        self.repo.commit("2026-03-10T09:00:00+06:00")
        other = Repo(self.host, "acme/two").commit("2026-03-10T09:00:00+06:00")
        self.write(f"lock: {DAY}")
        self.board(self.plan(), self.checked())
        self.write(f"lock: {DAY}", "    ref: main\n  - { name: learner-2, repo: acme/two, project: project-1, track: design }")
        look_up, said = state.last_head, io.StringIO()

        def broken(repo: str, *rest: str) -> str:
            if repo == "acme/one":
                raise OSError(39, "Directory not empty")
            return look_up(repo, *rest)

        with mock.patch.object(state, "last_head", broken), contextlib.redirect_stdout(said):
            planned = matrix.plan(read_entries(), force=False)
        self.assertEqual((planned[LEARNER]["fresh"], planned[LEARNER]["held"]), ("false", "the repo cannot be read after the lock date"))
        self.assertEqual((planned["sample--learner-2"]["fresh"], planned["sample--learner-2"]["run_head"]), ("true", other))
        self.assertIn("::warning::modules/sample/submissions.yml, learner-1: the commit to check was not found (OSError: ", said.getvalue())

    def test_an_entry_typed_wrong_stops_nobody(self) -> None:
        self.repo.commit("2026-03-10T09:00:00+06:00")
        Repo(self.host, "acme/two").commit("2026-03-10T09:00:00+06:00")
        good = "  - { name: learner-2, repo: acme/two, project: project-1, track: design }"
        for typed in ("    parts: api", "    parts: [api]", "    sources: web", "    env: [a]", "    on: 1", "  - only a name", "  -"):
            self.write(f"lock: {DAY}", f"{typed}\n{good}")
            entries = read_entries()
            wrong = [entry.errors[0] for entry in entries if entry.errors]
            self.assertEqual([said[:28] for said in wrong], [] if "on:" in typed else ["this entry is not written as"], typed)
            self.assertEqual(matrix.plan(entries, force=False)["sample--learner-2"]["fresh"], "true", typed)

    def test_git_leaves_nothing_running_in_a_folder_that_is_deleted(self) -> None:
        last, trace = self.repo.commit("2026-03-10T09:00:00+06:00"), self.root / "trace"
        with mock.patch.dict(os.environ, {"GIT_TRACE": str(trace)}):
            self.assertEqual(state.last_head("acme/one", "", "2026-03-10T23:59:59+06:00", ""), last)
        self.assertIn("git fetch", trace.read_text(encoding="utf-8"))
        self.assertNotIn("maintenance run", trace.read_text(encoding="utf-8"))

    def test_the_plan_step_tells_the_workflow(self) -> None:
        last = self.repo.commit("2026-03-10T09:00:00+06:00")
        self.repo.commit("2026-03-12T09:00:00+06:00")
        self.write(f"lock: {DAY}")
        found, _ = self.plan_step()
        self.assertEqual((found["fresh"], found["scan"][0]["ref"]), ([LEARNER], last))
        self.assertEqual(found["state"][LEARNER]["lock"], "2026-03-10T23:59:59+06:00 acme/one@")
        self.write("lock: 2026-03-01")
        found, said = self.plan_step()
        self.assertEqual((found["fresh"], found["scan"]), ([], []))
        self.assertIn("::warning::modules/sample/submissions.yml, learner-1: no commit up to the lock date 2026-03-01 23:59 +06:00", said)

    def plan_step(self) -> tuple[dict[str, Any], str]:
        out, said = self.root / "out", io.StringIO()
        out.unlink(missing_ok=True)
        with mock.patch.dict(os.environ, {"GITHUB_OUTPUT": str(out)}), contextlib.redirect_stdout(said):
            self.assertEqual(matrix.main(), 0)
        return {key: json.loads(value) for key, value in (line.split("=", 1) for line in out.read_text(encoding="utf-8").splitlines())}, said.getvalue()


class NothingInTimeTest(LockTest):
    def test_it_is_said_and_the_newest_commit_is_not_checked(self) -> None:
        self.repo.commit("2026-03-12T09:00:00+06:00")
        self.write(f"lock: {DAY}")
        item = self.plan(force=True)
        self.assertEqual((item["fresh"], item["held"]), ("false", "no commit up to the lock date 2026-03-10 23:59 +06:00"))
        self.assertEqual(self.board(item)["checks"]["lint"]["detail"], item["held"])
        self.assertEqual(self.saved(), {})

    def test_an_empty_repo_has_no_commit_either(self) -> None:
        self.write(f"lock: {DAY}")
        self.assertIn("no commit", self.plan()["held"])

    def test_a_saved_result_stays(self) -> None:
        self.repo.commit("2026-03-12T09:00:00+06:00")
        self.write()
        self.board(self.plan(), self.checked())
        before = self.saved()
        self.write(f"lock: {DAY}")
        row = self.board(self.plan(force=True))
        self.assertEqual((row["checks"]["lint"]["status"], self.saved()), ("pass", before))

    def test_a_waiting_recheck_does_not_hold_up_the_others(self) -> None:
        self.repo.commit("2026-03-12T09:00:00+06:00")
        Repo(self.host, "acme/two").commit("2026-03-09T09:00:00+06:00")
        self.write(f"lock: {DAY}", "    recheck: [lint]\n  - { name: learner-2, repo: acme/two, project: project-1, track: design }")
        self.assertEqual(matrix.plan(read_entries(), force=False)["sample--learner-2"]["fresh"], "true")


class JobTest(LockTest):
    def clone(self) -> Path:
        work = self.root / "work"
        subprocess.run(["git", "clone", "--quiet", str(self.repo.path), str(work)], check=True, capture_output=True)
        return work

    def run_job(self, work: Path) -> tuple[int, int]:
        """The step that picks the commit, then one check."""
        with (
            mock.patch.object(checks, "WORK", work),
            mock.patch.object(checks, "shell", lambda command: subprocess.run(command, shell=True, cwd=work, check=False, capture_output=True).returncode),
            mock.patch.object(checks, "RESULTS", self.root / "written"),
            mock.patch.dict(checks.CHECKS, {"aidlc": lambda entry: ("pass", "looked at")}),
            contextlib.redirect_stdout(io.StringIO()),
        ):
            return checks.main(["checks.py", "deadline", LEARNER]), checks.main(["checks.py", "aidlc", LEARNER])

    def test_it_moves_to_the_last_commit_up_to_the_lock(self) -> None:
        last = self.repo.commit("2026-03-10T09:00:00+06:00")
        self.repo.commit("2026-03-12T09:00:00+06:00")
        self.write(f'env: {{ SUBMISSION_DEADLINE: "2026-03-13T00:00:00+06:00" }}\nlock: {DAY}')
        work = self.clone()
        self.assertEqual(self.run_job(work), (0, 0))
        found = json.loads((self.root / "written" / LEARNER / "aidlc.json").read_text(encoding="utf-8"))
        self.assertTrue(last.startswith(found["commit"]))

    def test_the_secret_scan_reads_no_later_commit(self) -> None:
        self.write(f"lock: {DAY}")
        self.assertIn("--before=2026-03-10T23:59:59+06:00", self.secret_scan())
        self.write()
        self.assertNotIn("--before", self.secret_scan())

    def secret_scan(self) -> str:
        return scan_tools._security_commands(self.entry(), self.root, self.root)["gitleaks"][0]

    def test_it_writes_nothing_without_a_commit_in_time(self) -> None:
        self.repo.commit("2026-03-12T09:00:00+06:00")
        self.write(f"lock: {DAY}")
        self.assertEqual(self.run_job(self.clone()), (1, 1))
        self.assertEqual(self.run_job(self.root / "nowhere"), (1, 1))
        self.assertFalse((self.root / "written").exists())

    def test_the_old_setting_works_as_before(self) -> None:
        self.repo.commit("2026-03-12T09:00:00+06:00")
        self.write('env: { SUBMISSION_DEADLINE: "2026-03-10T23:00:00+06:00" }')
        self.assertEqual(self.run_job(self.clone()), (0, 0))

    def test_a_job_that_wrote_nothing_keeps_the_saved_result(self) -> None:
        self.repo.commit("2026-03-10T09:00:00+06:00")
        self.write(f"lock: {DAY}")
        self.board(self.plan(), self.checked())
        before = self.saved()
        row = self.board({**self.plan(force=True), "fingerprint": "new rules"})
        self.assertEqual((row["checks"]["lint"]["status"], self.saved()), ("pass", before))

    def test_a_typo_costs_no_saved_result(self) -> None:
        self.repo.commit("2026-03-10T09:00:00+06:00")
        self.write(f"lock: {DAY}")
        self.board(self.plan(), self.checked())
        before = self.saved()
        self.write(f"lock: {DAY}", "    lock: tomorrow")
        self.board({"fresh": "false"})
        self.assertEqual(self.saved(), before)


class SourceTest(LockTest):
    def test_other_repos_are_locked_too(self) -> None:
        web, late = Repo(self.host, "acme/web"), Repo(self.host, "acme/late")
        self.repo.commit("2026-03-10T09:00:00+06:00")
        last = web.commit("2026-03-10T08:00:00+06:00")
        web.commit("2026-03-12T08:00:00+06:00")
        late.commit("2026-03-12T08:00:00+06:00")
        self.write(f"lock: {DAY}", "    sources: [{ folder: web, repo: acme/web }, { folder: late, repo: acme/late }]")
        entries = read_entries()
        planned = matrix.plan(entries, force=False)
        self.assertEqual(planned[LEARNER]["run_sources"], {"web": last, "late": state.NO_COMMIT})
        sent = json.loads(matrix.jobs(entries, planned)["scan"][0]["sources"])
        self.assertEqual([(one["folder"], one["ref"]) for one in sent], [("web", last)])
        self.board(planned[LEARNER], self.checked())
        web.commit("2026-03-13T08:00:00+06:00")
        self.assertEqual(self.plan()["fresh"], "false")


class SiteTest(LockTest):
    def counts(self, until: str, checked: str = "") -> dict[str, Any]:
        folder = self.root / "copies"
        shutil.rmtree(folder, ignore_errors=True)
        subprocess.run(["git", "clone", "--quiet", "--bare", str(self.repo.path), str(folder / "acme__one.git")], check=True, capture_output=True)
        return RepoReader.from_files().read(GitCopy(folder, "acme/one", 20), checked, until)

    def test_only_what_was_there_by_the_lock_is_counted(self) -> None:
        self.repo.commit("2026-03-09T09:00:00+06:00")
        self.repo.commit("2026-03-10T23:59:59+06:00", "app.py")
        self.repo.git("tag", "one")
        self.repo.git("checkout", "--quiet", "-b", "late")
        newest = self.repo.commit("2026-03-11T00:00:00+06:00", "late.py")
        until = "2026-03-10T23:59:59+06:00"
        found = self.counts(until, newest)
        self.assertEqual([found[key] for key in ("commits", "files", "branches", "tags", "later")], [2, 2, 2, 1, 1])
        self.assertEqual([day for day, *_ in found["days"]], ["2026-03-09", "2026-03-10"])
        everything = self.counts("", newest)
        self.assertEqual((everything["commits"], everything["files"], "later" in everything), (3, 3, False))

    def test_a_commit_put_there_later_is_late_whatever_its_author_date(self) -> None:
        self.repo.commit("2026-03-09T09:00:00+06:00")
        self.repo.git("commit", "--quiet", "--amend", "--no-edit", at="2026-03-12T09:00:00+06:00")
        until = "2026-03-10T23:59:59+06:00"
        found = self.counts(until)
        self.assertEqual((found["commits"], found["later"], found["growth"]["until"]), (0, 1, until))

    def test_the_checked_commit_tells_when_it_was_put_there(self) -> None:
        checked = self.repo.commit("2026-03-09T09:00:00+06:00")
        self.repo.commit("2026-03-10T09:00:00+06:00", "app.py")
        self.assertEqual(self.counts("", checked)["made"], "2026-03-09T09:00:00+06:00")
        self.assertEqual(self.counts("", "0" * 40)["made"], "")

    def test_the_answers_carry_the_lock(self) -> None:
        self.write(f"lock: {DAY}", "    lock: 2999-01-01")
        locks = Locks().again()
        module = locks.dated([{"key": "sample", "learners": [{"id": LEARNER}]}], {LEARNER: {"later": 2}})[0]
        self.assertEqual(module["lock"], {"at": "2026-03-10T23:59:59+06:00", "passed": True})
        self.assertEqual(module["learners"][0]["lock"], {"at": "2999-01-01T23:59:59+06:00", "passed": False, "later": 2})
        self.assertNotEqual(locks.mark, Locks(locks.learners, locks.learners).mark)

    def test_without_a_lock_nothing_is_added(self) -> None:
        self.write()
        locks, module = Locks().again(), {"key": "sample", "learners": [{"id": LEARNER}]}
        self.assertEqual((locks.dated([module], {}), locks.mark), ([module], ""))

    def test_a_file_that_cannot_be_read_keeps_the_last_dates(self) -> None:
        lend_reader()
        self.write(f"lock: {DAY}")
        locks = Locks().again()
        (self.module / "submissions.yml").write_text("submissions: [", encoding="utf-8")
        with self.assertLogs("files", "WARNING"):
            self.assertEqual(locks.again(), locks)


if __name__ == "__main__":
    unittest.main()
