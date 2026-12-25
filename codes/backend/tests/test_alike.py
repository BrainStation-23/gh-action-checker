"""Which repos hold the same lines, over small repos made here."""

from __future__ import annotations

import json
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path

from app.contracts import RepoRef
from app.modules.activity.alike import lines_of
from app.modules.activity.git import GitCopy
from app.modules.activity.reader import RepoReader
from app.modules.activity.service import Activity
from app.settings import Settings
from little_site import RULES, One, alike_pair

AT = "2026-03-01T09:00:00+06:00"


class AlikeTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.folder = Path(box.name)
        self.settings = replace(Settings.read({}), activity_dir=self.folder)

    def followed(self, repos: dict[str, dict[str, str]], modules: dict[str, str] | None = None) -> Activity:
        refs = []
        for name, files in repos.items():
            repo = One(self.folder, name)
            repo.commit("feat: work", files, AT)
            refs.append(RepoRef(name, f"acme/{name}", GitCopy(self.folder, f"acme/{name}", 20).heads()["main"], module=(modules or {}).get(name, "shop")))
        found = Activity(self.settings, RepoReader.from_files())
        found.follow(refs)
        found.read_kept()
        return found

    def test_a_pair_is_found_whatever_its_files_are_called(self) -> None:
        shop = alike_pair(self.folder, self.settings).alike()["modules"]["shop"]
        [pair] = shop["pairs"]
        self.assertTrue(pair["look"])
        self.assertEqual([side["learner"] for side in pair["sides"]], ["learner-1", "learner-2"])
        self.assertEqual([side["lines"] for side in pair["sides"]], [50, 50])
        self.assertEqual((shop["repos"], shop["compared"], shop["missing"]), (2, 1, []))

    def test_side_by_side_the_lines_are_where_the_files_have_them(self) -> None:
        answer = alike_pair(self.folder, self.settings).beside("learner-1", "learner-2")
        assert answer
        [file] = json.loads(answer.body)["files"]
        self.assertEqual(file["paths"], ["api/leave.py", "src/rules.py"])
        self.assertEqual([day[:10] for day in file["since"]], ["2026-03-01", "2026-03-02"])
        [block] = file["blocks"]
        self.assertEqual((block["at"], block["lines"]), ([4, 4], 50))
        self.assertEqual(block["text"][0][0], "def casual(days: int) -> int:")

    def test_spaces_and_comments_hide_nothing(self) -> None:
        moved = "\n".join(f"  {line}  # mine" if not line.strip() else f"    {line}" for line in RULES.splitlines())
        [pair] = self.followed({"one": {"a.py": RULES}, "two": {"b.py": f"# all my own work\n{moved}"}}).alike()["modules"]["shop"]["pairs"]
        self.assertEqual({side["share"] for side in pair["sides"]}, {1.0})

    def test_what_many_repos_hold_is_a_template(self) -> None:
        many = {f"repo-{number}": {"app.py": RULES, "own.py": f"value_{number} = {number}\n" * 9} for number in range(5)}
        shop = self.followed(many).alike()["modules"]["shop"]
        self.assertEqual((shop["compared"], shop["pairs"]), (10, []))

    def test_made_files_other_modules_and_an_empty_repo_are_left_out(self) -> None:
        repos = {
            "one": {"app.py": RULES, "api/migrations/0001.py": RULES},
            "two": {"api/migrations/0001.py": RULES, "app.py": "x = 1\n"},
            "three": {"app.py": RULES},
            "four": {"README.md": "# Four\n"},
        }
        modules = self.followed(repos, {"three": "other"}).alike()["modules"]
        self.assertEqual((modules["shop"]["pairs"], modules["other"]["compared"]), ([], 0))
        self.assertEqual(modules["shop"]["missing"], ["two", "four"])

    def test_nobody_is_laid_beside_themself_a_stranger_or_another_module(self) -> None:
        found = self.followed({"one": {"a.py": RULES}, "two": {"a.py": RULES}, "three": {"a.py": RULES}}, {"three": "other"})
        for other in ("one", "nobody", "three"):
            self.assertIsNone(found.beside("one", other), other)
        self.assertIsNotNone(found.beside("two", "one"))

    def test_the_pages_never_get_what_a_repo_is_compared_by(self) -> None:
        report = alike_pair(self.folder, self.settings).report()
        self.assertNotIn("prints", report["learners"]["learner-1"])
        json.dumps(report)

    def test_a_line_that_says_nothing_does_not_count(self) -> None:
        rules = RepoReader.from_files().alike
        text = "import os\nfrom a import b\nusing System;\n{\n}\n\n// why\n* more\n);\nend\n#include <a.h>\nvalue = 1\n"
        self.assertEqual([line.number for line in lines_of(text, rules)], [12])


if __name__ == "__main__":
    unittest.main()
