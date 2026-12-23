"""What the checker's scripts write in English is said in Bangla, and the names the rules use stay."""

from __future__ import annotations

import re
import unittest
from typing import Final

from app.enums import Lang
from app.support.said import said, told

SENTENCES: Final = (
    "0 error(s) in 1 file(s)",
    "no secrets in the whole git history",
    "found secrets in the whole git history",
    "0/3 part(s) passed; no coverage report",
    "missing: README.md, .gitignore",
    "BMAD not run",
)
ENGLISH: Final = re.compile(r"\b(missing|error|found|passed|report|run|file|history)\b")


def _module(**check: object) -> dict[str, object]:
    part = {"name": "codeql-javascript-typescript", "status": "pass", "detail": "no issues"}
    learner = {
        "checks": {"quality": {"status": "pass", "detail": "no issues", "items": [part]}, "aidlc": check},
        "quality_parts": {"codeql": {"status": "pass", "detail": "no issues"}},
        "marks": [{"key": "docs", "detail": "missing: README.md"}],
    }
    return {"key": "acme", "learners": [learner]}


class SaidTest(unittest.TestCase):
    def test_says_the_sentences_of_the_checker_in_bangla(self) -> None:
        for sentence in SENTENCES:
            with self.subTest(sentence):
                self.assertNotRegex(said(Lang.BN).text(sentence), ENGLISH)

    def test_files_and_unknown_sentences_stay(self) -> None:
        self.assertIn("README.md, .gitignore", said(Lang.BN).text("missing: README.md, .gitignore"))
        self.assertEqual(said(Lang.BN).text("a sentence nobody wrote down"), "a sentence nobody wrote down")
        self.assertEqual(said(Lang.EN).text("missing: README.md"), "missing: README.md")

    def test_a_part_keeps_the_name_the_rules_know(self) -> None:
        learner = told([_module(status="fail", detail="missing: README.md", items=[])], Lang.BN)[0]["learners"][0]
        part = learner["checks"]["quality"]["items"][0]
        self.assertEqual(part["key"], "codeql-javascript-typescript")
        self.assertNotEqual(part["name"], part["key"])
        self.assertIn("codeql", learner["quality_parts"])

    def test_tells_the_page_when_a_file_is_absent(self) -> None:
        for lang in Lang:
            mark = told([_module(status="fail", detail="", items=[])], lang)[0]["learners"][0]["marks"][0]
            self.assertTrue(mark["absent"], lang)

    def test_a_linter_is_called_by_its_language_and_tool(self) -> None:
        for raw, plain in {
            "CSS_STYLELINT": "CSS · stylelint",
            "MARKDOWN_MARKDOWN_LINK_CHECK": "Markdown · link check",
            "POWERSHELL_POWERSHELL": "PowerShell",
            "NOBODY_KNOWS": "NOBODY_KNOWS",
        }.items():
            with self.subTest(raw):
                self.assertEqual(said(Lang.EN).name(raw), plain)

    def test_a_reason_names_them_the_same_way_in_both_languages(self) -> None:
        text = "2/4 linter(s) clean (flavor javascript); errors in CSS_STYLELINT (54), JAVASCRIPT_STANDARD (1)"
        for lang in Lang:
            with self.subTest(lang):
                self.assertIn("CSS · stylelint (54), JavaScript · standard (1)", said(lang).text(text))

    def test_a_setting_keeps_its_name(self) -> None:
        text = "SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false)"
        self.assertEqual(said(Lang.EN).text(text), text)


if __name__ == "__main__":
    unittest.main()
