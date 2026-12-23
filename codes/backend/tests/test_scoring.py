"""What passing takes: one number and the items needed in full, both from the rules, for marks that were given earlier."""

from __future__ import annotations

import unittest
from typing import Final

import scoring
from app.contracts import Json
from app.enums import Lang
from app.modules.site.saved import _judged
from app.support.said import said

RULES: Final[Json] = {
    "pass": 60,
    "categories": {"must": {"required": True}, "should": {"required": False}},
    "bands": [{"min": 0, "title": "Low"}, {"min": 70, "title": "High"}],
    "items": [{"key": "test", "title": "Tests", "category": "should", "marks": 90}, {"key": "secrets", "title": "No secrets", "category": "must", "marks": 10}],
}


def _row(share: float, secrets: str) -> Json:
    marks = [
        {"key": "test", "status": "partial", "share": share, "earned": 90 * share, "marks": 90, "detail": ""},
        {"key": "secrets", "status": secrets, "share": float(secrets == "pass"), "earned": 10 * (secrets == "pass"), "marks": 10, "detail": ""},
    ]
    return {"marks": marks, "passed": False, "needs": [], "should": [], "band": "", "earned": 0}


class Passing(unittest.TestCase):
    def test_enough_marks_pass(self) -> None:
        judged = _judged(_row(0.6, "pass"), RULES)
        self.assertEqual((judged["passed"], judged["needs"], judged["band"]), (True, [], "Low"))

    def test_too_few_marks_do_not(self) -> None:
        judged = _judged(_row(0.5, "pass"), RULES)
        self.assertEqual((judged["passed"], judged["needs"]), (False, ["60% of the marks"]))

    def test_a_required_item_stops_a_pass_at_any_total(self) -> None:
        judged = _judged(_row(1, "fail"), RULES)
        self.assertEqual((judged["passed"], judged["needs"]), (False, ["No secrets"]))

    def test_another_number_changes_the_answer_and_no_mark(self) -> None:
        row = _row(0.6, "pass")
        judged = _judged(row, {**RULES, "pass": 70})
        self.assertFalse(judged["passed"])
        self.assertEqual(judged["marks"], row["marks"])

    def test_marks_for_an_item_that_left_the_rules_keep_their_decision(self) -> None:
        row = _row(0.6, "pass")
        gone = {"key": "sonar", "status": "missing", "share": 0.0, "earned": 0, "marks": 5, "detail": ""}
        row = {**row, "marks": [*row["marks"], gone], "needs": ["60% of the marks"]}
        self.assertEqual(_judged(row, RULES), row)

    def test_a_module_sets_its_own_number(self) -> None:
        self.assertEqual(scoring.rules({"pass": 75})["pass"], 75)

    def test_the_rule_is_said_from_the_rules(self) -> None:
        self.assertEqual(scoring.pass_text(RULES), "at least 60% of the marks, and in full: No secrets")
        self.assertEqual(scoring.pass_text({**RULES, "pass": 0}), "No secrets")

    def test_what_is_short_is_said_in_bangla(self) -> None:
        self.assertEqual(said(Lang.BN).text("60% of the marks"), "৬০% নম্বর")



class CodeQL(unittest.TestCase):
    """Two marks read the quality check: one is CodeQL, by language, the other is the rest."""

    def marks(self, **parts: str) -> dict[str, tuple[str, float]]:
        items = [{"name": name.replace("_", "-"), "status": status, "detail": ""} for name, status in parts.items()]
        found = scoring.marks_of({"quality": {"status": "partial", "detail": "", "items": items}}, scoring.rules())
        return {mark.key: (mark.status, mark.earned) for mark in found if mark.key in {"quality", "codeql"}}

    def test_each_mark_has_its_own_parts(self) -> None:
        found = self.marks(complexity="fail", duplication="pass", codeql_csharp="pass", codeql_python="pass")
        self.assertEqual(found, {"quality": ("partial", 5.0), "codeql": ("pass", 5.0)})
        found = self.marks(complexity="pass", duplication="pass", codeql_csharp="pass", codeql_python="fail")
        self.assertEqual(found, {"quality": ("pass", 10.0), "codeql": ("partial", 2.5)})

    def test_no_language_for_it_fails_nobody(self) -> None:
        self.assertEqual(self.marks(complexity="pass", duplication="pass")["codeql"], ("na", 0.0))

    def test_the_total_is_a_hundred(self) -> None:
        self.assertEqual(sum(item["marks"] for item in scoring.rules()["items"]), 100)
