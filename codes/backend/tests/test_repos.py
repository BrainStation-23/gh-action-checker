"""One repo to look around in, and what its files say about AI: read from a small repo made here."""

from __future__ import annotations

import json
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path
from typing import Any
from unittest.mock import Mock, patch

from app.contracts import Asking, BadQuestion, Json, RepoRef
from app.enums import RepoPart
from app.modules.activity import browse
from app.modules.activity.git import GitCopy, GitError
from app.modules.activity.reader import RepoReader
from app.modules.activity.service import Activity
from app.settings import Settings
from app.support.kept import EACH, Kept
from test_activity import REPO, Repo

README = """# Shop
See [the plan](docs/plan.md), [the old plan](docs/gone.md) and [us](https://example.com/x.md).
The API is in `api/main.py` and `api/missing.py`; `System.Text.Json` and `node_modules/x.js` are no claim.

```bash
make up
make fly   # nobody wrote this
npm run dev
```
"""


class RepoTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        folder = Path(box.name)
        repo = Repo(folder)
        repo.commit("feat: start\n\nCo-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>", {"README.md": README, "docs/plan.md": "the plan\nছুটি\n", "Makefile": "up: api\n\techo\n"}, "2026-03-02T09:00:00+06:00")
        repo.commit("feat: api", {"api/main.py": "one = 1\ntwo = 2\n", ".claude/settings.json": '{"model": "claude-sonnet-5-6"}'}, "2026-03-03T09:00:00+06:00")
        repo.git("checkout", "-q", "-b", "idea")
        repo.commit("fix: two", {"api/main.py": "one = 1\ntwo = 3\n", "_bmad/a.md": "use Haiku 4.5"}, "2026-03-04T09:00:00+06:00")
        repo.git("tag", "v1")
        self.repo = repo
        self.copy = GitCopy(folder, REPO, 20)
        self.sha = self.copy.heads()["idea"]
        self.activity = Activity(replace(Settings.read({}), activity_dir=folder), RepoReader.from_files())
        self.activity.follow([RepoRef("learner-1", REPO, self.sha)])
        self.activity.read_kept()

    def look(self, part: RepoPart, **asked: Any) -> Json:
        found = self.activity.look("learner-1", part, Asking(**asked))
        assert found
        data: Json = json.loads(found.body)
        return data

    def told(self) -> Json:
        data: Json = self.activity.report()["learners"]["learner-1"]
        return data

    def test_what_a_repo_is_worked_on_with_is_there_to_filter_by(self) -> None:
        found = self.activity.uses()
        used = found["uses"]["learner-1"]
        self.assertEqual((used["assistant"], used["method"], used["language"]), (["claude"], ["bmad"], ["Python"]))
        self.assertIn("Opus 4.8", used["model"])
        self.assertNotIn("Haiku 4.5", used["model"])
        self.assertIn("claude", [tool["key"] for tool in found["tools"]])
        self.assertEqual(found["models"]["Opus 4.8"]["name"], "Anthropic")
        self.assertNotIn("Haiku 4.5", found["models"])
        proofs = found["proofs"]["learner-1"]
        self.assertEqual({proofs[key]["kind"] for key in ("claude", "Opus 4.8")}, {"signed"})

    def test_branches_are_measured_against_the_main_one(self) -> None:
        found = self.look(RepoPart.REFS)
        self.assertEqual((found["main"], [one["name"] for one in found["tags"]]), ("main", ["v1"]))
        self.assertEqual({one["name"]: (one["ahead"], one["behind"]) for one in found["branches"]}, {"main": (0, 0), "idea": (1, 0)})

    def test_reads_files_and_folders_at_any_ref(self) -> None:
        files = dict(self.look(RepoPart.TREE, ref="main")["files"])
        self.assertEqual((files["api"], files["api/main.py"] > 0), (-1, True))
        self.assertIn("two = 3", self.look(RepoPart.TEXT, ref="v1", path="api/main.py")["text"])
        self.assertIn("ছুটি", self.look(RepoPart.TEXT, ref="main", path="docs/plan.md")["text"])

    def test_a_file_larger_than_the_server_takes_is_cut_or_refused(self) -> None:
        asked = Asking(ref="main", path="docs/plan.md")
        size = len("the plan\nছুটি\n".encode())
        self.assertEqual(browse.text(self.copy, asked), {"text": "the plan\nছুটি\n", "cut": False, "bytes": size})
        with patch.object(browse, "MOST_TEXT", 5), patch.object(browse, "MOST_PICTURE", 5):
            self.assertEqual(browse.text(self.copy, asked), {"text": "the p", "cut": True, "bytes": size})
            with self.assertRaises(BadQuestion):
                browse.picture(self.copy, asked)

    def test_git_that_takes_too_long_is_an_error_not_half_an_answer(self) -> None:
        with self.assertRaises(GitError):
            GitCopy(self.repo.git_dir.parent, REPO, 0).first(100, "log")

    def test_each_entry_of_a_folder_names_its_last_commit(self) -> None:
        top = self.look(RepoPart.LATEST, ref="idea")["entries"]
        self.assertEqual([top[name]["title"] for name in ("README.md", ".claude", "api")], ["feat: start", "feat: api", "fix: two"])
        inside = self.look(RepoPart.LATEST, ref="main", path="api")["entries"]
        self.assertEqual({name: one["title"] for name, one in inside.items()}, {"main.py": "feat: api"})

    def test_a_commit_comes_with_its_changes(self) -> None:
        found = self.look(RepoPart.COMMIT, ref=self.sha)
        file = next(one for one in found["files"] if one["path"] == "api/main.py")
        self.assertEqual((file["status"], file["added"], file["removed"]), ("modified", 1, 1))
        self.assertIn("+two = 3", file["patch"])
        first = self.look(RepoPart.COMMITS, ref="main")["commits"][-1]["sha"]
        self.assertEqual({one["status"] for one in self.look(RepoPart.COMMIT, ref=first)["files"]}, {"added"}, "the first commit has no parent")

    def test_one_branch_is_counted_by_itself(self) -> None:
        main, idea = (self.look(RepoPart.WORK, ref=name) for name in ("main", "idea"))
        self.assertEqual((main["state"], main["commits"], main["branches"]), ("ready", 2, 1))
        self.assertEqual((idea["commits"], idea["last"][:10]), (3, "2026-03-04"))
        self.assertEqual({key: idea[key] for key in ("commits", "days", "people")}, {key: self.told()[key] for key in ("commits", "days", "people")})
        self.assertFalse({"grown", "growth", "written_commits", "tech"} & main.keys(), "what other pages ask for is not sent along")
        for name in ("no-such-branch", "v1", self.sha):
            with self.subTest(name), self.assertRaises(BadQuestion):
                self.look(RepoPart.WORK, ref=name)

    def test_history_blame_graph_and_search(self) -> None:
        self.assertEqual(len(self.look(RepoPart.COMMITS, ref="idea", path="api/main.py")["commits"]), 2)
        blame = self.look(RepoPart.BLAME, ref="idea", path="api/main.py")
        self.assertEqual([run[1:] for run in blame["runs"]], [[1, 1], [2, 1]])
        self.assertEqual(blame["commits"][self.sha]["title"], "fix: two")
        for part in (RepoPart.COMMITS, RepoPart.LATEST):
            with self.subTest(part), self.assertRaises(BadQuestion):
                self.look(part, ref="idea", path="..")
        self.assertEqual(self.look(RepoPart.COMMITS, ref="idea", path=":!api")["commits"], [], "a path is a name, not a pattern")
        graph = self.look(RepoPart.GRAPH)["commits"]
        self.assertEqual((len(graph), graph[0]["parents"]), (3, [graph[1]["sha"]]))
        self.assertEqual([line[:2] for line in self.look(RepoPart.SEARCH, ref="idea", find="TWO =")["lines"]], [["api/main.py", 2]])
        self.assertEqual(self.look(RepoPart.COMPARE, base="main", ref="idea"), {"ahead": 1, "behind": 0})

    def test_odd_signs_in_titles_and_files_mix_nothing_up(self) -> None:
        self.repo.commit("fix: a\x1fb", {"api/odd.py": "one\x0cauthor Nobody\ntwo\u2028three\n"}, "2026-03-05T09:00:00+06:00")
        sha = self.copy.heads()["idea"]
        self.assertEqual(self.look(RepoPart.LATEST, ref="idea", path="api")["entries"]["odd.py"]["title"], "fix: a\x1fb")
        self.assertEqual(self.look(RepoPart.COMMIT, ref=sha)["message"], "fix: a\x1fb")
        blame = self.look(RepoPart.BLAME, ref="idea", path="api/odd.py")
        self.assertEqual((blame["runs"], blame["commits"][sha]["name"]), ([[sha, 1, 2]], "শিক্ষার্থী"))
        nameless = Mock(run=Mock(side_effect=["0\t1\n", "2026-03-05T09:00:00+06:00\x1f\n"]))
        self.assertEqual(browse._branch(nameless, "idea", sha, "")["by"], "")

    def test_a_new_tag_is_seen_without_a_new_commit(self) -> None:
        self.assertEqual((self.told()["tags"], len(self.look(RepoPart.REFS)["tags"])), (1, 1))
        self.repo.git("tag", "v2")
        self.activity.read_kept()
        self.assertEqual((self.told()["tags"], len(self.look(RepoPart.REFS)["tags"])), (2, 2))

    def test_refuses_what_is_no_name_of_anything(self) -> None:
        for asked in ({"ref": "--output=x"}, {"ref": "main..idea"}, {"ref": "nope"}, {"ref": "main", "path": "/etc/passwd"}, {"ref": "main", "path": "gone.py"}, {"ref": "main", "path": "api/../../x"}):
            with self.subTest(asked), self.assertRaises(BadQuestion):
                self.look(RepoPart.TEXT, **asked)
        self.assertIsNone(self.activity.look("nobody", RepoPart.REFS, Asking()))
        self.assertIsNone(self.activity.picture("learner-1", Asking(ref="main", path="README.md")), "only pictures leave as they are")

    def test_a_model_is_known_by_its_surest_sign_and_a_template_says_nothing(self) -> None:
        found = {(one["model"], one["source"]) for one in self.told()["models"]}
        self.assertEqual(found, {("Opus 4.8", "signed"), ("Sonnet 5.6", "setup")})

    def test_finds_what_the_documents_claim_and_the_repo_does_not_have(self) -> None:
        claims = self.told()["claims"]
        self.assertEqual(self.look(RepoPart.WORK)["claims"], claims)
        self.assertEqual(self.activity.listed(self.activity.report())["learners"]["learner-1"]["claims"], {**claims, "list": []}, "among the others a repo says only how many")
        self.assertEqual(
            [(one["kind"], one["said"]) for one in claims["list"]],
            [("link", "docs/gone.md"), ("path", "api/missing.py"), ("command", "make fly"), ("command", "npm run dev")],
        )
        self.assertEqual((claims["checked"], claims["wrong"]), (7, 4))

    def test_many_repos_are_still_a_small_answer(self) -> None:
        one = self.told()
        many = {"learners": {str(number): {**one, "latest": one["latest"][:1] * 400} for number in range(600)}}
        listed = self.activity.listed(many)["learners"]["0"]
        self.assertEqual((len(listed["latest"]), listed["touched"], {len(way["samples"]) for way in listed["ways"]}), (10, [], {0}))
        self.assertEqual({way["key"]: way["count"] for way in listed["ways"]}, {way["key"]: way["count"] for way in one["ways"]})

    def test_the_guess_at_tokens_is_a_range(self) -> None:
        tokens = self.told()["tokens"]
        self.assertTrue(0 < tokens["least"] <= tokens["most"])
        self.assertGreater(tokens["lines"], 0, "the lines of the signed commit")


class KeptTest(unittest.TestCase):
    def test_the_one_unused_for_the_longest_goes_first(self) -> None:
        kept: Kept[str, str] = Kept(2 * EACH + 100, len)
        for key in ("a", "b"):
            kept.put(key, "xxx")
        kept.get("a")
        kept.put("c", "xxx")
        self.assertEqual([kept.get(key) for key in "abc"], ["xxx", None, "xxx"])

    def test_many_small_answers_count_for_what_they_take(self) -> None:
        kept: Kept[int, str] = Kept(10 * EACH, len)
        for key in range(100):
            kept.put(key, "")
        self.assertLess(sum(kept.get(key) is not None for key in range(100)), 10)


if __name__ == "__main__":
    unittest.main()
