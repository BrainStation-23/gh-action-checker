"""A document is judged by what it says: it counts wherever it lies in the docs folders and under any of its usual names."""

from __future__ import annotations

import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from typing import Any
from unittest import mock

import aidlc_check
import architecture_check
import config
import one_folder
import rules
from documents import plain
from submissions import Entry, Module, entry_of

WORDS = "word " * 90
AGENT = "BMAD agent: PM\n"
STORY = "As a clerk I want a list so that I see it.\nGiven a list, when I open it, then I see it.\n"
WHO = {f"GIT_{role}_{part}": "learner-1" for role in ("AUTHOR", "COMMITTER") for part in ("NAME", "EMAIL")}


class TreeTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.root = Path(box.name) / "work"
        self.root.mkdir()
        self.settings = config.load({"AIDLC_MIN_STORIES": 1})[0]
        aidlc_check.configure(self.settings)
        self.addCleanup(aidlc_check.configure, config.load()[0])

    def write(self, **files: str) -> None:
        for name, text in files.items():
            self.put(name, text)

    def put(self, name: str, text: str = WORDS) -> None:
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")

    def result(self, name: str, track: str = "code") -> aidlc_check.Result:
        return next(result for result in aidlc_check.run(self.root, track) if result.name == name)


class NamesTest(TreeTest):
    def test_a_name_is_read_the_way_people_write_it(self) -> None:
        for name in ("01_User Stories.md", "user-stories.md", "3-User_Stories.md"):
            self.assertEqual(plain(name), "user-stories", name)
        self.assertEqual(plain("20260310-requirements.md"), "20260310-requirements")

    def test_every_required_document_is_found_by_its_usual_names(self) -> None:
        names = {
            "aidlc-docs/aidlc-state.md": "| Requirements | done |\n",
            "docs/03-requirement-analysis.md": WORDS,
            "docs/01-brd.md": WORDS,
            "docs/02_PRD.md": WORDS,
            "docs/04-srs.md": WORDS,
            "docs/personas.md": WORDS,
            "aidlc-docs/inception/user-stories/epics/001-leads.md": WORDS,
            "aidlc-docs/inception/user-stories/stories/001-leads.md": STORY,
            "aidlc-docs/inception/execution-plan.md": WORDS,
            "docs/05-architecture.md": WORDS,
            "docs/06-database-erd.md": WORDS,
            "aidlc-docs/build-and-test-summary.md": WORDS,
        }
        for name, text in names.items():
            self.put(name, text)
        found = self.result("AI-DLC files")
        self.assertTrue(found.passed, found.detail)
        for name in ("requirements", "design or plan", "design sections", "stories and acceptance criteria", "construction records", "state file"):
            self.assertTrue(self.result(name).passed, name)

    def test_a_missing_document_is_named_by_the_path_to_put_it_at(self) -> None:
        self.put("docs/prd.md")
        self.assertIn("inception/requirements/brd.md", self.result("AI-DLC files").detail)
        self.assertNotIn("prd.md", self.result("AI-DLC files").detail)

    def test_the_record_of_a_review_is_not_the_document(self) -> None:
        self.put("aidlc-docs/reviews/20260310-requirements.md")
        self.assertIn("inception/requirements/requirements.md", self.result("AI-DLC files").detail)

    def test_code_in_the_text_is_no_template_line(self) -> None:
        self.put("docs/prd.md", f"{WORDS} `GET /leads/<id>`")
        library = aidlc_check.library(self.root)
        self.assertIsNone(aidlc_check.TEMPLATE_LINE.search(library.find("inception/requirements/prd.md")[0].prose))
        self.put("docs/prd.md", f"{WORDS} <role>")
        library = aidlc_check.library(self.root)
        self.assertIsNotNone(aidlc_check.TEMPLATE_LINE.search(library.find("inception/requirements/prd.md")[0].prose))

    def test_the_newer_folder_of_ai_dlc_counts(self) -> None:
        home = "aidlc/spaces/default/intents/one"
        self.write(**{
            f"{home}/aidlc-state.md": "- [x] Requirements\n- [ ] Design\n",
            f"{home}/audit/day-1.md": WORDS,
            f"{home}/inception/requirements-analysis/questions.md": "Which shop?\n[Answer]: Both\n",
            f"{home}/construction/one/code-summary.md": WORDS,
        })
        for name in ("aidlc-docs folder", "state file", "questions answered", "construction records", "audit log"):
            self.assertTrue(self.result(name).passed, name)

    def test_the_first_folder_that_asks_answers_for_the_questions(self) -> None:
        self.put("aidlc-docs/inception/questions.md", "Which shop?\n[Answer]: Both\n")
        self.put("docs/template.md", "Which shop?\n[Answer]:\n")
        self.assertTrue(self.result("questions answered").passed)
        self.put("aidlc-docs/inception/questions.md", "Which shop?\n[Answer]:\n")
        self.assertFalse(self.result("questions answered").passed)

    def test_everyone_is_judged_on_the_same_list(self) -> None:
        self.put("README.md", "# Setup\n# Usage\n# Tests\n")
        bare = [result.name for result in aidlc_check.run(self.root)]
        self.put("aidlc-docs/aidlc-state.md")
        self.assertEqual(bare, [result.name for result in aidlc_check.run(self.root)])

    def test_the_other_names_belong_to_documents_that_are_asked_for(self) -> None:
        asked = {plain(name) for track in ("code", "design", "service-desk") for name in aidlc_check.RULES.files(track)}
        self.assertLessEqual({str(name) for name in rules.load()["aidlc"]["other_names"]}, asked)
        self.assertLessEqual(rules.one_file_each(), asked)


class BmadTest(TreeTest):
    def test_it_is_installed_and_every_business_document_names_its_agent(self) -> None:
        self.put("docs/brd.md", f"**BMAD Agent**: Mary\n{WORDS}")
        self.assertIn("not installed", self.result("BMAD").detail)
        (self.root / "_bmad").mkdir()
        self.assertTrue(self.result("BMAD").passed)
        self.put("docs/prd.md", WORDS)
        self.assertEqual(self.result("BMAD").detail, "no 'BMAD agent:' line in: docs/prd.md")

    def test_no_document_is_no_pass(self) -> None:
        (self.root / "_bmad").mkdir()
        self.assertFalse(self.result("BMAD").passed)

    def test_the_records_of_ai_dlc_need_no_agent(self) -> None:
        (self.root / "_bmad").mkdir()
        self.put("aidlc/spaces/one/requirements.md", WORDS)
        self.put("docs/brd.md", AGENT)
        self.assertIn("1 business doc", self.result("BMAD").detail)


class IgnoreTest(TreeTest):
    def covered(self, *docker: str) -> str:
        self.put(".gitignore", "\n".join([".env", *aidlc_check.RULES.ignored.ai_dirs]))
        self.put("src/api/Dockerfile", "FROM scratch\n")
        for path in docker:
            self.put(path, ".git\n.env\n")
        return self.result("ignore files").detail

    def test_any_folder_above_the_dockerfile_may_hold_the_ignore_file(self) -> None:
        self.assertIn("no .dockerignore for src/api/Dockerfile", self.covered())
        self.put("src/api/.dockerignore", "bin\n")
        self.assertIn("src/api/.dockerignore does not cover: .git, .env", self.result("ignore files").detail)
        self.assertIn("none committed", self.covered(".dockerignore"))

    def test_the_file_named_after_the_dockerfile_counts(self) -> None:
        self.assertIn("for 1 Dockerfile(s)", self.covered("src/api/Dockerfile.dockerignore"))


class LayerTest(TreeTest):
    def layers(self, part: str) -> str:
        found = architecture_check._layers({"stack": "dotnet", "path": part}, self.root, 2, rules.layers())
        return f"{found['status']} {found['detail']}"

    def test_the_projects_of_a_solution_are_its_layers(self) -> None:
        for name in ("src/Shop.Api/Program.cs", "src/Shop.Domain/Lead.cs", "src/Modules/Shop.Infrastructure/Db.cs", "src/Other.Core/A.cs"):
            self.put(name, "class A {}\n")
        self.assertEqual(self.layers("src/Shop.Api"), "pass found: entry points, logic, data")

    def test_a_part_alone_needs_its_own_layers(self) -> None:
        self.put("src/Shop.Api/Program.cs", "class A {}\n")
        self.assertIn("fail", self.layers("src/Shop.Api"))
        self.put("backend/src/Shop.Application/A.cs", "class A {}\n")
        self.put("backend/src/Shop.Infrastructure/A.cs", "class A {}\n")
        self.assertIn("pass", self.layers("backend"))


class OneFolderTest(TreeTest):
    """A repo with last week's project at its top and this week's in a folder."""

    def git(self, *words: str) -> None:
        env = {**os.environ, **WHO, "GIT_CONFIG_GLOBAL": os.devnull}
        subprocess.run(["git", *words], cwd=self.root, env=env, check=True, capture_output=True)

    def commit(self, **files: str) -> None:
        self.write(**files)
        self.git("add", "-A")
        self.git("commit", "--quiet", "-m", "docs: more")

    def cut(self, **raw: Any) -> Entry:
        module = Module("sample", "Sample", "", True, {}, {}, self.root)
        entry = entry_of({"name": "learner-1", "repo": "acme/one", "stack": "node", "folder": "week-2", **raw}, module, {"node": "node"}, set())
        with mock.patch("builtins.print"):
            self.assertEqual(one_folder.only_folder(entry, self.root), 0)
        return entry

    def begin(self) -> None:
        self.git("init", "--quiet", "--initial-branch=main")
        self.commit(**{"_bmad/core.md": "x", ".gitignore": ".env\n", "aidlc-docs/inception/brd.md": AGENT, "src/old.ts": "x"})
        self.commit(**{"week-2/README.md": "# Setup\n", "week-2/.gitignore": "dist\n"})

    def test_the_rest_of_the_repo_is_gone(self) -> None:
        self.begin()
        self.cut()
        self.assertEqual({path.name for path in self.root.iterdir()}, {".git", "README.md", ".gitignore"})

    def test_what_a_repo_keeps_once_counts_for_the_folder(self) -> None:
        self.begin()
        self.commit(**{"aidlc-docs/crm/prd.md": AGENT})
        self.cut()
        self.assertEqual(self.result("BMAD").detail, "installed in _bmad/ at the top of the repo, agent named in 1 business doc(s)")
        self.assertNotIn(".env", self.result("ignore files").detail)
        self.assertEqual(self.result("aidlc-docs folder").detail, "aidlc-docs/ (top of the repo) found")

    def test_documents_older_than_the_folder_are_another_projects(self) -> None:
        self.begin()
        self.cut()
        self.assertIn("aidlc-docs/ at the top of the repo is older", self.result("aidlc-docs folder").detail)

    def test_the_trainer_can_say_whose_they_are(self) -> None:
        self.begin()
        self.cut(docs="aidlc-docs")
        self.assertTrue(self.result("BMAD").passed)

    def test_a_docs_folder_nobody_reads_is_that_entrys_mistake(self) -> None:
        module = Module("sample", "Sample", "", True, {}, {}, self.root)
        for raw, wrong in (({"folder": "week-2", "docs": "papers"}, "must be aidlc-docs"), ({"docs": "docs"}, "only goes with folder")):
            entry = entry_of({"name": "learner-1", "repo": "acme/one", "stack": "node", **raw}, module, {"node": "node"}, set())
            self.assertIn(wrong, " ".join(entry.errors))


if __name__ == "__main__":
    unittest.main()
