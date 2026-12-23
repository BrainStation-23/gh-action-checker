"""What the checker's scripts write in English is said in Bangla, and the names the rules use stay."""

from __future__ import annotations

import re
import unittest
from collections.abc import Iterator
from typing import Any, Final

from app.enums import Lang, Status
from app.settings import ROOT
from app.support.answers import words
from app.support.reading import READER
from app.support.said import said, told

SENTENCES: Final = (
    "0 error(s) in 1 file(s)",
    "no secrets in the whole git history",
    "found secrets in the whole git history",
    "0/3 part(s) passed; no coverage report",
    "missing: README.md, .gitignore",
    "BMAD not run",
    "no secrets in the history of the checked branch",
    "no test was counted; test count not read, 10s",
    "`npm test` exit 1; why: the test script does not take --coverage",
    "install did not finish, the checker's disk was full; re-run it",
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


def _spoken(value: Any) -> Iterator[str]:
    """Every sentence of the guide: a text, or what an entry calls its text."""
    if isinstance(value, dict):
        yield from (item for key, item in value.items() if key in ("text", "title", "lede", "means", "group") and isinstance(item, str))
        yield from (text for key, item in value.items() if key != "rows" and not isinstance(item, str) for text in _spoken(item))
    if isinstance(value, list):
        yield from (text for item in value for text in ([item] if isinstance(item, str) else _spoken(item)))


class SaidTest(unittest.TestCase):
    def test_every_cause_of_a_failure_has_its_bangla(self) -> None:
        causes = [str(sign["why"]) for sign in READER.yaml(ROOT / "config" / "rules.yml")["causes"]]
        self.assertEqual([cause for cause in causes if said(Lang.BN).text(f"why: {cause}: Error: raw line").count(cause)], [])

    def test_every_sentence_of_the_guide_has_its_bangla(self) -> None:
        guide, known = READER.yaml(ROOT / "config" / "guide.yml"), words("bn.text")
        self.assertEqual([text for text in _spoken({"rules": guide["rules"], "paper": guide["paper"], "path": guide["path"]}) if text.strip() not in known], [])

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

    def test_what_is_wrong_and_costs_nothing_has_a_state_the_pages_know(self) -> None:
        items = [{"name": "design files", "status": "warn", "detail": "missing: docs", "rules": [{"name": "Useless", "status": "warn"}]}]
        for lang in Lang:
            part = told([_module(status="pass", detail="", items=items)], lang)[0]["learners"][0]["checks"]["aidlc"]["items"][0]
            self.assertEqual([part["status"], part["rules"][0]["status"]], [Status.PARTIAL, Status.PARTIAL], lang)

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
