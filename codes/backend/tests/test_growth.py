"""How a repo grew, on small repos made here: no network, no learner data."""

from __future__ import annotations

import json
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path

from app.contracts import BadQuestion, Json, RepoRef, Share
from app.enums import FileKind, GrowthSign, Milestone
from app.modules.activity.history import old_path
from app.modules.activity.reader import RepoReader
from app.modules.activity.service import Activity
from app.settings import Settings
from test_activity import REPO, Repo

ONE = "learner-1"
SIGN = "\n\nCo-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"


class GrowthTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.folder = Path(box.name)
        self.repo = Repo(self.folder)
        self.reader = RepoReader.from_files()

    def service(self, checked: str = "", until: str = "", own: str = "") -> Activity:
        service = Activity(replace(Settings.read({}), activity_dir=self.folder), self.reader)
        service.follow([RepoRef(ONE, REPO, checked, until, Share(own))])
        service.read_kept()
        return service

    def grown(self, checked: str = "", until: str = "", branch: str = "", own: str = "") -> Json:
        answer = self.service(checked, until, own).grown(ONE, branch)
        assert answer
        found: Json = json.loads(answer.body)
        return found

    def head(self) -> str:
        return (self.folder / "acme__shop.git" / "refs" / "heads" / "main").read_text().strip()

    def three(self) -> None:
        self.repo.commit("docs: ছুটির নিয়ম", {"README.md": "a\nb\n", "docs/plan.md": "x\n" * 10}, "2026-03-02T09:00:00+06:00")
        self.repo.commit(f"feat: list{SIGN}", {"src/list.py": "c\n" * 30, "tests/test_list.py": "t\n" * 5}, "2026-03-03T10:00:00+06:00")
        self.repo.commit("chore: docker", {"Dockerfile": "FROM x\n", "dist/app.js": "z\n" * 900}, "2026-03-05T11:00:00+06:00")

    def test_what_stood_after_every_commit(self) -> None:
        self.three()
        found = self.grown()
        self.assertEqual([one["sizes"] for one in found["steps"]], [[0, 0, 0, 12, 0], [30, 5, 0, 12, 0], [30, 5, 1, 12, 0]])
        self.assertEqual(len(FileKind), 5)
        firsts = [[Milestone.README], [Milestone.CODE, Milestone.TEST], [Milestone.DOCKER]]
        self.assertEqual([one["firsts"] for one in found["steps"]], firsts)
        self.assertEqual([one["signed"] for one in found["steps"]], [False, True, False])
        self.assertEqual((found["off"], found["skipped"], found["locked"], found["few"], found["people"]), (0, 0, None, 200, ["শিক্ষার্থী"]))
        self.assertEqual([one["fresh"] for one in found["steps"]], [[None, None, None, 12, None], [30, 5, None, None, None], [None, None, 1, None, None]])
        self.assertEqual(found["steps"][1]["top"], [["src/list.py", 30, 0], ["tests/test_list.py", 5, 0]])

    def test_each_sign_is_a_part_and_its_whole(self) -> None:
        self.three()
        signs = {
            GrowthSign.STEPS: [35, 48],
            GrowthSign.SMALL: [3, 3],
            GrowthSign.DAYS: [3, 4],
            GrowthSign.DOCS: [12, 12],
            GrowthSign.TESTS: [1, 1],
            GrowthSign.KEPT: [48, 48],
        }
        self.assertEqual(self.grown()["signs"], signs)

    def test_no_code_leaves_two_signs_out(self) -> None:
        self.repo.commit("docs: a", {"README.md": "a\n"}, "2026-03-02T09:00:00+06:00")
        signs = self.grown()["signs"]
        self.assertEqual((signs["docs"], signs["tests"], signs["days"]), (None, None, [1, 1]))

    def test_a_moved_file_takes_its_lines_along(self) -> None:
        self.repo.commit("feat: a", {"src/check.py": "c\n" * 20}, "2026-03-02T09:00:00+06:00")
        self.repo.git("mv", "src/check.py", "src/check_test.py")
        self.repo.commit("test: a", {}, "2026-03-02T10:00:00+06:00")
        self.assertEqual([one["sizes"][:2] for one in self.grown()["steps"]], [[20, 0], [0, 20]])

    def test_late_commits_are_drawn_and_not_counted(self) -> None:
        self.three()
        found = self.grown(until="2026-03-03T23:59:00+06:00")
        self.assertEqual((found["locked"], len(found["steps"])), (2, 3))
        self.assertEqual((found["signs"]["days"], found["signs"]["small"]), ([2, 2], [2, 2]))
        early = self.grown(until="2026-03-01T00:00:00+06:00")
        self.assertEqual((early["locked"], set(early["signs"].values())), (0, {None}))

    def test_the_marked_branch_comes_first_then_the_fullest(self) -> None:
        self.repo.commit("docs: a", {"README.md": "a\n"}, "2026-03-02T09:00:00+06:00")
        checked = self.head()
        self.repo.git("switch", "--quiet", "-c", "work")
        self.repo.commit("feat: b", {"b.py": "b\n" * 9}, "2026-03-02T10:00:00+06:00")
        found = self.grown(checked)
        branches = [{"name": "work", "commits": 2, "checked": True}, {"name": "main", "commits": 1, "checked": True}]
        self.assertEqual((found["branch"], found["branches"], found["checked"]), ("work", branches, 0))
        self.assertEqual(len(self.grown(checked, branch="main")["steps"]), 1)
        found = self.grown(checked, own="main")
        self.assertEqual((found["branch"], [(one["name"], one["checked"]) for one in found["branches"]]), ("main", [("main", True), ("work", False)]))
        with self.assertRaises(BadQuestion):
            self.service().grown(ONE, "nowhere")

    def test_a_merge_is_no_step(self) -> None:
        self.repo.commit("feat: a", {"a.py": "a\n"}, "2026-03-02T09:00:00+06:00")
        self.repo.git("switch", "--quiet", "-c", "side")
        self.repo.commit("feat: b", {"b.py": "b\n"}, "2026-03-02T10:00:00+06:00")
        self.repo.git("switch", "--quiet", "main")
        self.repo.git("merge", "--quiet", "--no-ff", "-m", "Merge side", "side", at="2026-03-02T11:00:00+06:00")
        found = self.grown(self.head(), branch="main")
        self.assertEqual((len(found["steps"]), found["checked"], found["steps"][-1]["sizes"][0]), (2, 1, 2))

    def test_long_texts_are_cut_and_a_long_history_keeps_its_end(self) -> None:
        self.repo.commit("x" * 900, {f"{'deep/' * 40}a.py": "a\n"}, "2026-03-02T09:00:00+06:00")
        self.repo.commit("feat: b", {"b.py": "b\n"}, "2026-03-02T10:00:00+06:00")
        first = self.grown()["steps"][0]
        self.assertEqual((len(first["title"]), first["title"][-1], len(first["top"][0][0]), first["top"][0][0][-4:]), (160, "…", 160, "a.py"))
        self.reader = replace(self.reader, growth=replace(self.reader.growth, steps=1))
        found = self.grown(until="2026-03-02T09:30:00+06:00")
        self.assertEqual((found["skipped"], len(found["steps"]), found["steps"][0]["sizes"][0], found["locked"]), (1, 1, 2, 0))

    def test_the_overview_has_every_repo(self) -> None:
        service = self.service()
        self.assertEqual(service.growth(), {"learners": {ONE: {"state": "ready"}}})
        self.assertIsNone(service.grown(ONE, ""))
        self.assertIsNone(service.grown("nobody", ""))
        self.three()
        row = self.service().growth()["learners"][ONE]
        self.assertEqual((row["branch"], row["commits"], row["sizes"], len(row["points"])), ("main", 3, [30, 5, 1, 12, 0], 3))
        self.assertNotIn("growth", service.report()["learners"][ONE])

    def test_the_overview_says_what_counts_and_draws_what_came_later(self) -> None:
        self.three()
        row = self.service(until="2026-03-03T23:59:00+06:00").growth()["learners"][ONE]
        self.assertEqual((row["commits"], row["sizes"], len(row["points"])), (2, [30, 5, 0, 12, 0], 3))
        late = self.service(until="2026-03-01T00:00:00+06:00").growth()["learners"][ONE]
        self.assertEqual((late["commits"], late["sizes"]), (0, [0, 0, 0, 0, 0]))

    def test_the_path_before_a_rename(self) -> None:
        paths = ("a.py", "a.py => b.py", "src/{old => new}/a.py", "src/{ => new}/a.py", "src/{old => }/a.py")
        self.assertEqual([old_path(path) for path in paths], ["", "a.py", "src/old/a.py", "src/a.py", "src/old/a.py"])


if __name__ == "__main__":
    unittest.main()
