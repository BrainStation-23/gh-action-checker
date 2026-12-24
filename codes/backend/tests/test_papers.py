"""What the checker takes for a document, an answer, a data model and a layer, with invented projects."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

import aidlc_check
import architecture_check
import ignore_check
import rules
from documents import Library


class PapersTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.root = Path(box.name)

    def put(self, path: str, text: str) -> None:
        target = self.root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text, encoding="utf-8")

    def docs(self) -> Library:
        return aidlc_check.library(self.root)

    def test_an_answer_in_a_list_or_in_bold_is_an_answer(self) -> None:
        self.put("aidlc-docs/inception/questions.md", "Which stack?\n- **[Answer]:** FastAPI\n")
        self.assertTrue(aidlc_check.check_questions(self.docs()).passed)
        self.put("aidlc-docs/inception/questions.md", "Which stack?\n- **[Answer]:** FastAPI\nWhich database?\n- **[Answer]:**\nLater\n")
        self.assertFalse(aidlc_check.check_questions(self.docs()).passed)

    def test_an_answer_on_the_next_line_does_not_fill_an_empty_one(self) -> None:
        self.put("aidlc-docs/inception/questions.md", "[Answer]:\n\nWhich database?\n[Answer]: PostgreSQL\n")
        self.assertFalse(aidlc_check.check_questions(self.docs()).passed)

    def test_a_brd_holds_the_requirements_and_questions_about_them_do_not(self) -> None:
        self.put("aidlc-docs/inception/requirements/requirement-verification-questions.md", "word " * 900)
        self.assertFalse(aidlc_check.check_requirements(self.docs()).passed)
        self.put("aidlc-docs/inception/requirements/brd.md", "word " * 900)
        found = aidlc_check.check_requirements(self.docs())
        self.assertEqual((found.passed, found.detail), (True, "aidlc-docs/inception/requirements/brd.md"))

    def test_a_data_model_may_be_drawn_in_another_design_document(self) -> None:
        needed = "inception/application-design/data-model.md"
        drawn = "```mermaid\nerDiagram\n  LEARNER ||--o{ LEAVE : asks\n```\n"
        self.assertFalse(aidlc_check._is_drawn(self.docs(), "data-model"))
        self.put("aidlc-docs/inception/application-design/architecture.md", drawn)
        self.assertTrue(aidlc_check._is_drawn(self.docs(), "data-model"))
        self.assertFalse(aidlc_check._is_drawn(self.docs(), "personas"), needed)

    def test_the_mark_at_the_start_of_a_file_is_no_letter(self) -> None:
        self.put(".gitignore", "\ufeff.env\n")
        self.assertEqual(ignore_check._patterns(self.root / ".gitignore"), [".env"])

    def test_a_gitignore_need_not_name_every_ai_tool(self) -> None:
        self.put(".gitignore", ".env\n.claude/\n")
        self.put("api/Dockerfile", "FROM node:24\n")
        self.put("api/.dockerignore", ".git\n.env\n")
        found = aidlc_check.check_ignore_files(self.docs())
        self.assertTrue(found.passed, found.detail)
        self.assertIn("worth adding to .gitignore: .cursor", found.detail)
        self.assertNotIn(".claude", found.detail)

    def test_an_open_secret_or_a_committed_ai_folder_still_fails(self) -> None:
        self.put(".gitignore", ".claude/\n")
        self.put("api/Dockerfile", "FROM node:24\n")
        self.put(".agents/skill.md", "a")
        found = aidlc_check.check_ignore_files(self.docs())
        self.assertFalse(found.passed)
        self.assertEqual(found.detail, ".gitignore does not cover: .env; AI tool folder committed: .agents/; no .dockerignore for api/Dockerfile")

    def test_a_layer_is_a_folder_or_the_kind_of_a_file_never_a_test(self) -> None:
        part = {"stack": "node", "path": "api"}
        self.put("api/tests/controllers/a.ts", "a")
        self.put("api/src/leave/leave.service.ts", "a")
        found = architecture_check._layers(part, self.root, 2, rules.layers())
        self.assertEqual((found["status"], found["detail"]), ("fail", "found: logic; missing: entry points, data"))
        self.put("api/src/leave/LeaveController.cs", "a")
        self.assertEqual(architecture_check._layers(part, self.root, 2, rules.layers())["status"], "pass")


if __name__ == "__main__":
    unittest.main()
