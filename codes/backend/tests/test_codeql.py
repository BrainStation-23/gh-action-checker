"""CodeQL's levels stand with its rules in the packs, not with the results: an error must be read as one."""

from __future__ import annotations

import json
import os
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from typing import Any, cast
from unittest import mock

import checks
import codeql_report
import report
import rules
import site_data
from config import Settings
from scoring import Summary
from submissions import CHECKS, Entry, stacks

from app.enums import Lang
from app.support.said import said

SQL = {"id": "js/sql-injection", "shortDescription": {"text": "Database query"}, "defaultConfiguration": {"level": "error"}}
UNUSED = {"id": "js/unused", "shortDescription": {"text": "Unused variable"}, "defaultConfiguration": {"level": "note"}}
PLAIN = {"id": "js/plain", "defaultConfiguration": {"enabled": True}}


def result(rule: dict[str, Any], at: int, path: str, line: int, pack: int = 1) -> dict[str, Any]:
    place = {"physicalLocation": {"artifactLocation": {"uri": path}, "region": {"startLine": line}}}
    return {"ruleId": rule["id"], "rule": {"id": rule["id"], "index": at, "toolComponent": {"index": pack}}, "locations": [place]}


def sarif(*results: dict[str, Any]) -> dict[str, Any]:
    packs = [{"name": "codeql/util", "rules": []}, {"name": "codeql/javascript-queries", "rules": [UNUSED, SQL, PLAIN]}]
    return {"runs": [{"tool": {"driver": {"name": "CodeQL"}, "extensions": packs}, "results": list(results)}]}


class CodeqlTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.file = Path(box.name) / "javascript.sarif"

    def read(self, data: dict[str, Any], *excluded: str) -> list[codeql_report.Rule]:
        self.file.write_text(json.dumps(data), encoding="utf-8")
        return codeql_report.read([self.file], list(excluded))

    def check(self, data: dict[str, Any], **limits: str) -> checks.Outcome:
        self.file.write_text(json.dumps(data), encoding="utf-8")
        settings = Settings({"QUALITY_MAX_ERRORS": "-1", "QUALITY_MAX_ERROR_PERCENT": "0", "QUALITY_MAX_WARNINGS": "-1", "QUALITY_EXCLUDE": "**/vendor/**", **limits})
        with mock.patch.dict(os.environ, {"SARIF_DIR": str(self.file.parent), "LANGUAGE": "javascript-typescript"}), \
                mock.patch.object(checks, "WORK", self.file.parent):
            return checks.check_codeql(cast(Entry, SimpleNamespace(settings=settings)))

    def test_the_level_comes_from_the_pack(self) -> None:
        found = self.read(sarif(result(UNUSED, 0, "a.js", 1), result(SQL, 1, "b%20c.js", 7), result(PLAIN, 2, "a.js", 2)))
        self.assertEqual([(rule.key, rule.level, rule.places) for rule in found],
                         [("js/sql-injection", "error", ["b c.js:7"]), ("js/plain", "warning", ["a.js:2"]), ("js/unused", "note", ["a.js:1"])])

    def test_a_rule_kept_in_the_driver_or_named_only_by_id_is_found_too(self) -> None:
        old = {"runs": [{"tool": {"driver": {"rules": [UNUSED, SQL]}}, "results": [{"ruleId": "js/sql-injection", "ruleIndex": 1}]}]}
        self.assertEqual(codeql_report.counts(self.read(old))["error"], 1)
        bare = sarif({"ruleId": "js/sql-injection"})
        self.assertEqual(codeql_report.counts(self.read(bare))["error"], 1)

    def test_places_are_cut_and_all_are_counted(self) -> None:
        rule, = self.read(sarif(*(result(SQL, 1, "a.js", line) for line in range(1, 10))))
        self.assertEqual((rule.count, len(rule.places)), (9, codeql_report.PLACES))

    def test_what_is_not_the_learners_code_is_left_out(self) -> None:
        paths = ("vendor/x.js", "web/vendor/y.js", "src/vendors.js", "web/app.min.js")
        found = self.read(sarif(*(result(SQL, 1, path, 1) for path in paths)), "**/vendor/**", "**/*.min.js")
        self.assertEqual([rule.places for rule in found], [["src/vendors.js:1"]])

    def test_an_error_fails_and_a_note_does_not(self) -> None:
        said = self.check(sarif(result(SQL, 1, "a.js", 3), result(UNUSED, 0, "a.js", 1)))
        self.assertEqual(said[:2], ("fail", "1 error(s), 0 warning(s), 1 note(s); errors in 1 of 0 file(s), 100.0% (allowed 0%)"))
        self.assertEqual([item["status"] for item in cast(tuple[str, str, list[checks.Item]], said)[2]], ["fail", "warn"])
        self.assertEqual(self.check(sarif(result(UNUSED, 0, "a.js", 1)))[0], "pass")
        self.assertEqual(self.check(sarif(result(SQL, 1, "vendor/a.js", 3)))[:2], ("pass", "0 error(s), 0 warning(s), 0 note(s)"))

    def test_the_allowed_share_of_files_decides(self) -> None:
        for name in [f"src/{number}.ts" for number in range(38)] + ["a.js", "b.js", "c.py", "vendor/x.js"]:
            path = self.file.parent / name
            path.parent.mkdir(exist_ok=True)
            path.touch()
        twice = sarif(result(SQL, 1, "a.js", 3), result(SQL, 1, "a.js", 9), result(SQL, 1, "b.js", 1))
        status, detail = self.check(twice, QUALITY_MAX_ERROR_PERCENT="5")[:2]
        self.assertEqual((status, detail.split("; ")[1]), ("pass", "errors in 2 of 40 file(s), 5.0% (allowed 5%)"))
        self.assertEqual(self.check(twice, QUALITY_MAX_ERROR_PERCENT="4.9")[0], "fail")
        self.assertEqual(self.check(twice, QUALITY_MAX_ERROR_PERCENT="-1")[:2], ("pass", "3 error(s), 0 warning(s), 0 note(s)"))
        self.assertEqual(self.check(twice, QUALITY_MAX_ERROR_PERCENT="-1", QUALITY_MAX_ERRORS="2")[0], "fail")

    def test_the_share_is_told_in_bangla(self) -> None:
        self.assertEqual(said(Lang.BN).text("errors in 3 of 192 file(s), 1.6% (allowed 5%)"), "১৯২টি ফাইলের ৩টিতে ভুল, ১.৬% (৫% পর্যন্ত চলে)")
        self.assertIn("ভুল আছে", said(Lang.BN).text("errors in CSS_STYLELINT (148)"))

    def test_every_language_that_is_scanned_has_its_files(self) -> None:
        spoken = {str(stack.get("codeql") or "none") for stack in stacks().values()} - {"none"}
        self.assertEqual({language for language in spoken if not rules.codeql_files(language)}, set())

    def test_what_was_found_reaches_the_page_and_the_report(self) -> None:
        item = {**codeql_report.Rule("js/sql-injection", "Database query", "error", 2, ["a.js:3"]).item(), "status": "fail"}
        part = {"status": "fail", "detail": "1 error(s)", "items": [item]}
        plain = {"status": "pass", "detail": "0 function(s)", "items": [{"name": "a.js:1"}]}
        row = SimpleNamespace(entry=mock.MagicMock(), results={}, status=dict.fromkeys(CHECKS, "pass"), detail=dict.fromkeys(CHECKS, ""),
                              commit="", marks=[], summary=Summary(0, 0, 0, "", False, [], []),
                              quality_parts={"codeql-python": part, "complexity": plain})
        with mock.patch.object(site_data.state, "branch_of", return_value="main"):
            told = site_data._learner(cast(site_data.SiteRow, row))
        self.assertEqual(told["quality_parts"]["codeql-python"]["rules"], [item])
        self.assertNotIn("rules", told["quality_parts"]["complexity"])
        self.assertIn("| error | Database query | 2 | `a.js:3` |", "\n".join(report._quality({"codeql-python": part})))


if __name__ == "__main__":
    unittest.main()
