"""One repo with the work of two modules: on a branch of its own, in a folder, or both. The repos are made here: no network."""

from __future__ import annotations

import contextlib
import io
import json
import shutil
import subprocess
import unittest
from dataclasses import replace
from pathlib import Path
from typing import Any
from unittest import mock

import checks
import matrix
from app.contracts import Json, RepoRef, Share
from app.enums import RepoState
from app.modules.activity.git import GitCopy
from app.modules.activity.reader import RepoReader
from app.modules.activity.service import Activity
from app.modules.site.shares import shares
from app.settings import Settings
from app.support.codehost import CodeHost
from app.support.projects import by_week
from submissions import read_entries
from test_lock import LEARNER, LockTest

DAY = "2026-03-{:02}T09:00:00+06:00"
LATER = "sample--learner-2"
CRM = "feature/crm"


class SharedTest(LockTest):
    """A repo with one module's work on main, and the next module's in week-2/ on a branch that started there."""

    def put(self, at: int, path: str, text: str = "one line\n") -> str:
        (self.repo.path / path).parent.mkdir(parents=True, exist_ok=True)
        (self.repo.path / path).write_text(text, encoding="utf-8")
        self.repo.git("add", "-A")
        self.repo.git("commit", "--quiet", "-m", f"feat: {path}", at=DAY.format(at))
        return self.repo.git("rev-parse", "HEAD")

    def two_modules(self) -> tuple[str, str]:
        self.put(1, "leave/app.py", "leave = 1\n" * 5)
        first = self.put(2, "README.md", "# Leave\n")
        self.repo.git("checkout", "--quiet", "-b", CRM)
        self.put(3, "week-2/app.py", "lead = 1\n" * 3)
        second = self.put(4, "week-2/README.md", "# Leads\n")
        self.repo.git("checkout", "--quiet", "main")
        return first, second


class FolderTest(SharedTest):
    def job(self) -> tuple[int, Path]:
        work = self.root / "work"
        shutil.rmtree(work, ignore_errors=True)
        subprocess.run(["git", "clone", "--quiet", "-b", CRM, str(self.repo.path), str(work)], check=True, capture_output=True)
        quiet = mock.patch.object(checks, "shell", lambda _: 0), contextlib.redirect_stdout(io.StringIO())
        with contextlib.chdir(self.root), mock.patch.object(checks, "WORK", Path("work")), quiet[0], quiet[1]:
            return checks.main(["checks.py", "deadline", LEARNER]), work

    def test_only_the_folder_is_checked(self) -> None:
        _, second = self.two_modules()
        self.write("", f"    ref: {CRM}\n    folder: ./week-2/")
        said, work = self.job()
        self.assertEqual((said, sorted(path.name for path in work.iterdir())), (0, [".git", "README.md", "app.py"]))
        self.assertEqual((work / "README.md").read_text(encoding="utf-8"), "# Leads\n")
        head = subprocess.run(["git", "-C", str(work), "rev-parse", "HEAD"], check=True, capture_output=True, text=True).stdout.strip()
        self.assertEqual(head, second)

    def test_a_folder_that_is_not_there_checks_nothing(self) -> None:
        self.two_modules()
        self.write("", f"    ref: {CRM}\n    folder: week-3")
        self.assertEqual(self.job(), (1, self.root / "work"))
        self.assertEqual((self.check(), (self.root / "written").exists()), (1, False))
        self.write("", f"    ref: {CRM}\n    folder: week-2")
        self.job()
        self.assertEqual((self.check(), (self.root / "written" / LEARNER / "aidlc.json").is_file()), (0, True))

    def check(self) -> int:
        looked = mock.patch.dict(checks.CHECKS, {"aidlc": lambda _: ("pass", "looked at")})
        with looked, mock.patch.object(checks, "WORK", self.root / "work"), mock.patch.object(checks, "RESULTS", self.root / "written"):
            with contextlib.redirect_stdout(io.StringIO()):
                return checks.main(["checks.py", "aidlc", LEARNER])

    def test_a_folder_that_points_out_of_the_repo_checks_nothing(self) -> None:
        self.two_modules()
        self.repo.git("checkout", "--quiet", CRM)
        (self.repo.path / "away").symlink_to(self.root)
        self.repo.git("add", "-A")
        self.repo.git("commit", "--quiet", "-m", "feat: away")
        self.write("", f"    ref: {CRM}\n    folder: away")
        self.assertEqual(self.job()[0], 1)

    def test_a_name_outside_the_repo_is_that_entrys_mistake(self) -> None:
        for folder in ("../other", "/etc", "week-2/../../x"):
            self.write("", f"    folder: {folder}")
            self.assertIn("must be a folder inside the repo", " ".join(self.entry().errors), folder)
        for folder in ("", ".", "./"):
            self.write("", f"    folder: '{folder}'")
            self.assertEqual((self.entry().folder, self.entry().errors), ("", []), folder)

    def test_a_new_folder_is_a_new_check(self) -> None:
        self.two_modules()
        self.write()
        self.board(self.plan(), self.checked())
        self.assertEqual(self.plan()["fresh"], "false")
        self.write("", "    folder: leave")
        self.assertEqual(self.plan()["fresh"], "true")


class RecheckTest(SharedTest):
    def test_a_learner_with_nothing_saved_does_not_wait_for_a_recheck(self) -> None:
        self.two_modules()
        self.write()
        self.board(self.plan(), self.checked())
        second = "\n  - { name: learner-2, repo: acme/one, ref: feature/crm, project: project-1, track: design }"
        self.write("", f"    recheck: [lint]{second}")
        found = matrix.plan(read_entries(), force=False)
        self.assertEqual([(found[one]["fresh"], found[one]["checks"]) for one in (LEARNER, LATER)], [("true", ["lint"]), ("true", [])])

    def test_a_recheck_without_a_result_ends(self) -> None:
        self.two_modules()
        self.write()
        self.board(self.plan(), self.checked())
        self.write("", "    recheck: [security]")
        item = self.plan()
        self.assertEqual((item["fresh"], item["checks"]), ("true", ["security"]))
        row = self.board(item)
        self.assertEqual(row["checks"]["lint"]["status"], "pass")
        after = self.plan()
        self.assertEqual((after["fresh"], after["checks"]), ("true", []))
        self.board(after, self.checked())
        self.assertEqual(self.plan()["fresh"], "false")


def module(key: str, week: str, *rows: Json) -> Json:
    return {"key": key, "week": week, "title": key, "learners": list(rows)}


def row(learner: str, repo: str, branch: str, commit: str = "", folder: str = "") -> Json:
    return {"id": learner, "repo": repo, "branch": branch, "commit": commit, "folder": folder}


class ShareTest(unittest.TestCase):
    def test_the_earlier_module_gives_way_to_the_later_one(self) -> None:
        crm = module("crm", "Week 2", row("crm--a", "acme/one", CRM, "2222222", "week-2"), row("crm--b", "acme/two", "main"))
        hr = module("hr", "Week 1", row("hr--a", "Acme/One", "main", "1111111"), row("hr--b", "acme/three", "main"))
        found = shares([crm, hr])
        self.assertEqual(found["hr--a"], Share("main", "", (), (CRM,)))
        self.assertEqual(found["crm--a"], Share(CRM, "week-2", ("main", "1111111"), ()))
        self.assertEqual((found["crm--b"], found["hr--b"]), (Share("main"), Share("main")))

    def test_people_of_one_module_share_a_repo_whole(self) -> None:
        found = shares([module("hr", "Week 1", row("hr--a", "acme/one", "main"), row("hr--b", "acme/one", "develop"))])
        self.assertEqual(list(found.values()), [Share("main"), Share("develop")])

    def test_week_ten_comes_after_week_two(self) -> None:
        weeks = [module("a", "Week 10"), module("b", ""), module("c", "Week 2")]
        self.assertEqual([one["key"] for one in sorted(weeks, key=by_week)], ["c", "a", "b"])


class CountTest(SharedTest):
    def copy(self, share: Share) -> GitCopy:
        folder = self.root / "copies"
        if not folder.exists():
            subprocess.run(["git", "clone", "--quiet", "--bare", str(self.repo.path), str(folder / "acme__one.git")], check=True, capture_output=True)
        return GitCopy(folder, "acme/one", 20, share=share)

    def counted(self, share: Share, commit: str) -> dict[str, Any]:
        found = RepoReader.from_files().read(self.copy(share), commit)
        return {key: found[key] for key in ("commits", "files", "branches")} | {"lines": sum(one["lines"] for one in found["languages"])}

    def test_each_module_counts_its_own_commits(self) -> None:
        first, second = self.two_modules()
        self.assertEqual(self.counted(Share("main", "", (), (CRM,)), first), {"commits": 2, "files": 2, "branches": 1, "lines": 6})
        self.assertEqual(self.counted(Share(CRM, "week-2", ("main", first)), second), {"commits": 2, "files": 2, "branches": 1, "lines": 4})
        self.assertEqual(self.counted(Share(), second), {"commits": 4, "files": 4, "branches": 2, "lines": 10})

    def test_every_path_is_seen_from_the_folder(self) -> None:
        first, second = self.two_modules()
        copy = self.copy(Share(CRM, "week-2", ("main", first)))
        self.assertEqual(copy.files(second), [("README.md", 8), ("app.py", 27)])
        self.assertEqual((copy.lines(second), sorted(copy.blobs(second))), ({"README.md": 1, "app.py": 3}, ["README.md", "app.py"]))
        self.assertEqual(copy.matching(second, "leads", 9), [("README.md", 1, "# Leads")])
        self.assertEqual((copy.text(second, "README.md"), copy.size(second, "app.py"), copy.blob(second, "README.md", 3)), ("# Leads\n", 27, b"# L"))
        self.assertEqual((copy.files(first), copy.lines(first), copy.size(first, "app.py")), ([], {}, None))

    def test_a_module_merged_into_the_first_branch_still_counts(self) -> None:
        first, _ = self.two_modules()
        self.repo.git("merge", "--quiet", "--no-ff", "-m", "merge", CRM, at=DAY.format(5))
        merged = self.repo.git("rev-parse", "HEAD")
        self.assertEqual(self.counted(Share(CRM, "week-2", ("main", merged)), merged)["commits"], 2)
        self.assertEqual(self.counted(Share(CRM, "week-2", ("main", first)), merged)["commits"], 2)

    def second_on_its_branch(self) -> str:
        """The second module without a folder of its own. Gives the first one's checked commit."""
        self.put(1, "leave/app.py", "leave = 1\n" * 100)
        first = self.put(2, "README.md", "# Leave\n")
        self.repo.git("checkout", "--quiet", "-b", CRM)
        self.put(3, "lead/app.py", "lead = 1\n" * 5)
        self.put(4, "lead/list.py", "list = 1\n" * 5)
        self.repo.git("checkout", "--quiet", "main")
        return first

    def commits(self, share: Share) -> int:
        return int(RepoReader.from_files().read(self.copy(share), "")["commits"])

    def test_a_merged_branch_without_a_folder_counts_its_own_commits(self) -> None:
        first = self.second_on_its_branch()
        self.repo.git("merge", "--quiet", "--no-ff", "-m", "merge", CRM, at=DAY.format(5))
        self.assertEqual(self.commits(Share(CRM, "", ("main", first))), 2)

    def test_a_merged_and_deleted_branch_counts_what_came_after_the_first_module(self) -> None:
        first = self.second_on_its_branch()
        self.repo.git("merge", "--quiet", "--no-ff", "-m", "merge", CRM, at=DAY.format(5))
        self.repo.git("branch", "--quiet", "-D", CRM)
        self.assertEqual(self.commits(Share(CRM, "", ("main", first))), 3)

    def test_one_branch_in_turn_counts_from_the_checked_commit(self) -> None:
        first = self.put(1, "leave/app.py")
        self.put(2, "lead/app.py")
        self.put(3, "lead/list.py")
        self.assertEqual(self.commits(Share("main", "", ("main", first))), 2)

    def test_growth_starts_where_the_first_module_ended(self) -> None:
        first = self.second_on_its_branch()
        found = RepoReader.from_files().read(self.copy(Share(CRM, "", ("main", first))), "")
        self.assertEqual([sum(point[1:]) for point in found["growth"]["points"]], [106, 111])
        self.assertEqual(json.loads(found["grown"][CRM].body)["off"], 0)

    def test_a_repo_that_cannot_be_fetched_stays_failed(self) -> None:
        settings = Settings.read({"ACTIVITY_DIR": str(self.root / "copies"), "GIT_RETRIES": "0"})
        activity = Activity(replace(settings, code_host=CodeHost.silent("none")), RepoReader.from_files())
        activity.follow((RepoRef(LEARNER, "acme/one", ""), RepoRef(LATER, "acme/one", "", share=Share(CRM, "", ("main",)))))
        for _ in range(2):
            activity.refresh()
            states = [one["state"] for one in activity.report()["learners"].values()]
            self.assertEqual((states, activity.online), ([RepoState.FAILED, RepoState.FAILED], False))

    def test_a_branch_that_is_gone_leaves_the_whole_repo(self) -> None:
        first, _ = self.two_modules()
        self.assertEqual(self.counted(Share("feature/gone", "", ("main", first)), first)["branches"], 2)

    def test_another_branch_is_counted_by_itself(self) -> None:
        first, second = self.two_modules()
        for name, folder, files in ((CRM, "week-2", ["README.md", "app.py"]), ("main", "", ["README.md", "leave/app.py"])):
            with self.subTest(name):
                copy = self.copy(Share(CRM, "week-2", ("main", first)))
                tip = copy.narrow(name)
                self.assertEqual((tip, copy.share.folder), (second if name == CRM else first, folder))
                self.assertEqual((sorted(path for path, _ in copy.files(tip)), RepoReader.from_files().count(copy, tip)["commits"]), (files, 2))

    def test_both_projects_of_one_repo_are_answered(self) -> None:
        first, second = self.two_modules()
        refs = (
            RepoRef(LEARNER, "acme/one", first, share=Share("main", "", (), (CRM,))),
            RepoRef(LATER, "acme/one", second, share=Share(CRM, "week-2", ("main", first))),
        )
        self.copy(Share())
        activity = Activity(Settings.read({"ACTIVITY_DIR": str(self.root / "copies")}), RepoReader.from_files())
        activity.follow(refs)
        activity.read_kept()
        learners = activity.report()["learners"]
        self.assertEqual([(learners[one.learner]["commits"], learners[one.learner]["files"]) for one in refs], [(2, 2), (2, 2)])


if __name__ == "__main__":
    unittest.main()
