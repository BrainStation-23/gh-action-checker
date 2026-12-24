"""The git reader against a small repo made here: no network, no learner data."""

from __future__ import annotations

import subprocess
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path

from app.contracts import RepoRef
from app.enums import CommitKind, ProofKind, RepoState
from app.modules.activity.git import GitCopy, GitError
from app.modules.activity.history import kind_of, new_path
from app.modules.activity.reader import RepoReader
from app.modules.activity.service import Activity
from app.settings import Settings

REPO = "acme/shop"
WHO = {"GIT_AUTHOR_EMAIL": "learner-1@example.com", "GIT_COMMITTER_EMAIL": "learner-1@example.com", "GIT_COMMITTER_NAME": "শিক্ষার্থী"}


class Repo:
    """A work tree whose .git sits where GitCopy looks for it."""

    def __init__(self, folder: Path) -> None:
        self.tree = folder / "tree"
        self.git_dir = folder / "acme__shop.git"
        self.tree.mkdir()
        self.git("init", "--quiet", "--initial-branch=main")

    def git(self, *words: str, at: str = "2026-03-02T09:30:00+06:00") -> None:
        env = {
            **WHO,
            "PATH": "/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin",
            "GIT_AUTHOR_NAME": "শিক্ষার্থী",
            "GIT_AUTHOR_DATE": at,
            "GIT_COMMITTER_DATE": at,
            "GIT_CONFIG_GLOBAL": "/dev/null",
        }
        subprocess.run(
            ["git", "--git-dir", str(self.git_dir), "--work-tree", str(self.tree), *words],
            check=True,
            env=env,
            capture_output=True,
            cwd=self.tree,
        )

    def commit(self, message: str, files: dict[str, str], at: str) -> None:
        for path, text in files.items():
            target = self.tree / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(text, encoding="utf-8")
        self.git("add", "-A")
        self.git("commit", "--quiet", "-m", message, at=at)


class ActivityTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.folder = Path(box.name)
        self.repo = Repo(self.folder)
        self.reader = RepoReader.from_files()

    def read(self) -> dict[str, object]:
        return self.reader.read(GitCopy(self.folder, REPO, 20), "")

    def test_counts_own_lines_by_day_and_hour(self) -> None:
        self.repo.commit(
            "feat: ছুটির আবেদন", {"src/নাম.py": "a\nb\n", "_bmad/core.py": "x\n" * 50, "tests/test_a.py": "t\n"}, "2026-03-02T09:30:00+06:00"
        )
        self.repo.commit("update docs", {"README.md": "one\n"}, "2026-03-03T23:10:00+06:00")
        data = self.read()
        self.assertEqual(data["days"], [["2026-03-02", 1, 3, 0, 0], ["2026-03-03", 1, 1, 0, 0]])
        self.assertEqual((data["streak"], data["files"], data["given"], data["lines"]), (2, 3, 1, 4))
        self.assertEqual(data["fileKinds"], {"code": 2, "test": 1, "docs": 1})
        hours = data["hours"]
        assert isinstance(hours, list)
        self.assertEqual([at for at, count in enumerate(hours) if count], [9, 24 + 23])
        self.assertEqual(data["people"], [{"name": "শিক্ষার্থী", "commits": 2, "share": 1.0, "added": 4, "removed": 0, "last": "2026-03-03"}])

    def test_a_signed_commit_is_proof_and_names_the_model(self) -> None:
        self.repo.commit(
            "feat: a\n\nCo-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>", {"a.py": "a\n"}, "2026-03-02T09:30:00+06:00"
        )
        self.repo.commit("docs: how Claude was used", {"b.md": "b\n"}, "2026-03-02T10:30:00+06:00")
        data = self.read()
        self.assertEqual((data["signed"], [(one["model"], one["source"], one["count"]) for one in data["models"]]), (1, [("Opus 4.8", "signed", 1)]))
        self.assertEqual(self.proofs(data), {"claude": [ProofKind.SIGNED]})

    def test_a_model_name_is_no_proof_of_its_maker_tool(self) -> None:
        self.repo.commit("feat: a\n\nCo-Authored-By: Opus 4.8 <bot@puku.sh>", {"a.py": "a\n"}, "2026-03-02T09:30:00+06:00")
        data = self.read()
        self.assertEqual((data["signed"], [(one["model"], one["source"], one["count"]) for one in data["models"]]), (1, [("Opus 4.8", "signed", 1)]))
        self.assertEqual(self.proofs(data), {"puku": [ProofKind.SIGNED]})

    def test_counts_the_log_of_the_work_with_ai(self) -> None:
        old = '## Entry\n**Timestamp**: 2026-03-02T09:00:00Z\n**User Input**: "শুরু করো"\n**AI Response**: ok\n'
        new = "- **Timestamp**: 2026-03-03T09:00:00Z\n- **Event**: HUMAN_TURN\n**Timestamp**: 2026-03-03T09:01:00Z\n**Event**: SUBAGENT_DISPATCHED\n"
        self.repo.commit("docs: log", {"aidlc-docs/audit.md": old + new, "aidlc-docs/plan.md": "a\nb\n"}, "2026-03-03T10:00:00+06:00")
        data = self.read()
        log = data["log"]
        self.assertEqual((log["entries"], log["asked"], log["helpers"]), (3, 2, 1))
        self.assertEqual(log["days"], [["2026-03-02", 1, 1], ["2026-03-03", 2, 1]])
        self.assertEqual((data["papers"]["files"], data["papers"]["lines"]), (2, 10))

    def test_a_setup_file_names_the_tool(self) -> None:
        self.repo.commit(
            "chore: setup", {"_bmad/_config/manifest.yaml": "ides:\n  - claude-code\n", "AGENTS.md": "x\n"}, "2026-03-02T09:30:00+06:00"
        )
        self.assertEqual(self.proofs(self.read()), {"claude": [ProofKind.SETUP], "agents": [ProofKind.FILES], "bmad": [ProofKind.FILES]})

    def test_gitignore_is_a_hint_only_when_it_names_few_tools(self) -> None:
        self.repo.commit("chore: ignore", {".gitignore": ".cursor/\n"}, "2026-03-02T09:30:00+06:00")
        self.assertEqual(self.proofs(self.read()), {"cursor": [ProofKind.HINT]})
        self.repo.commit("chore: installer", {".gitignore": ".cursor/\n.claude/\n.codex/\n.gemini/\n"}, "2026-03-03T09:30:00+06:00")
        self.assertEqual(self.proofs(self.read()), {})

    def test_describes_each_commit_for_the_graphs(self) -> None:
        self.repo.commit("feat: ছুটির আবেদন", {"src/a.py": "a\n" * 60, "tests/test_a.py": "t\n"}, "2026-03-02T09:30:00+06:00")
        self.repo.commit("wip", {"README.md": "one\n", "_bmad/core.py": "x\n" * 5000}, "2026-03-03T10:00:00+06:00")
        data = self.read()
        self.assertEqual(data["dayKinds"], [["2026-03-02", {"feat": 1}], ["2026-03-03", {"other": 1}]])
        self.assertEqual(data["moves"], [["feat", "code", 60], ["other", "docs", 1], ["feat", "test", 1]])
        self.assertEqual((data["written"], data["sizes"]), (2, {"tiny": 1, "medium": 1}))
        self.assertEqual(data["habits"], {"typed": 1, "small": 2, "tested": 1, "written": 1})
        latest = data["latest"]
        assert isinstance(latest, list)
        self.assertEqual(latest[0][1:], ["2026-03-03T10:00:00+06:00", "other", "tiny", 1, 0, 1, False])

    def test_a_merge_is_not_work_of_its_own(self) -> None:
        self.repo.commit("feat: a", {"a.py": "a\n"}, "2026-03-02T09:30:00+06:00")
        self.repo.git("switch", "--quiet", "-c", "side")
        self.repo.commit("feat: b", {"b.py": "b\n"}, "2026-03-02T10:30:00+06:00")
        self.repo.git("switch", "--quiet", "main")
        self.repo.git("merge", "--quiet", "--no-ff", "-m", "Merge side", "side")
        data = self.read()
        self.assertEqual((data["commits"], data["merges"], data["written"]), (3, 1, 2))

    def test_a_repo_without_commits(self) -> None:
        self.assertEqual(self.read(), {"commits": 0, "made": ""})

    def test_service_serves_what_is_on_disk_and_survives_a_bad_name(self) -> None:
        self.repo.commit("feat: a", {"a.py": "a\n"}, "2026-03-02T09:30:00+06:00")
        service = Activity(replace(Settings.read({}), activity_dir=self.folder), self.reader)
        good, bad = RepoRef("learner-1", REPO, ""), RepoRef("learner-2", "../etc", "")
        service.follow([good, bad])
        self.assertEqual(service.report()["learners"]["learner-1"], {"state": RepoState.WAITING})
        service._read(good, fetch=False)
        service._read(bad, fetch=False)
        states = {learner: one["state"] for learner, one in service.report()["learners"].items()}
        self.assertEqual(states, {"learner-1": RepoState.READY, "learner-2": RepoState.FAILED})
        before = service.revision
        service._read(good, fetch=False)
        self.assertEqual(service.revision, before)
        service.follow([bad])
        self.assertEqual((set(service._found), set(service._seen)), ({"learner-2"}, set()), "whoever left the list is let go")

    @staticmethod
    def proofs(data: dict[str, object]) -> dict[str, list[str]]:
        tools = data["tools"]
        assert isinstance(tools, list)
        return {tool["key"]: [proof["kind"] for proof in tool["proofs"]] for tool in tools}


class NamesTest(unittest.TestCase):
    def test_only_a_plain_repo_name_reaches_git(self) -> None:
        for name in ("", "acme", "../x/y", "acme/..", "acme/../x", "-x/shop", "acme/shop;id", "file:///tmp/x"):
            with self.subTest(name), self.assertRaises(GitError):
                GitCopy(Path("/nonexistent"), name, 5)

    def test_an_option_is_not_a_commit(self) -> None:
        self.assertFalse(GitCopy(Path("/nonexistent"), REPO, 5).has("--help"))

    def test_renamed_paths(self) -> None:
        self.assertEqual(
            [new_path(path) for path in ("a.py", "a.py => b.py", "src/{old => new}/a.py", "src/{ => new}/a.py", "src/{old => }/a.py")],
            ["a.py", "b.py", "src/new/a.py", "src/new/a.py", "src/a.py"],
        )

    def test_kinds(self) -> None:
        aliases = {"feature": "feat"}
        titles = {
            "feat(web): x": CommitKind.FEAT,
            "Feature: x": CommitKind.FEAT,
            "fix!: x": CommitKind.FIX,
            "Merge x": CommitKind.OTHER,
            "wip: x": CommitKind.OTHER,
        }
        self.assertEqual({title: kind_of(title, aliases) for title in titles}, titles)


if __name__ == "__main__":
    unittest.main()
