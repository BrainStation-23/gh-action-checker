"""A fail names what was found and where, and never the secret itself."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

import findings


class ToldTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.out = Path(box.name)

    def told(self, tool: str, data: object) -> str:
        path = self.out / f"{tool}.json"
        path.write_text(json.dumps(data), encoding="utf-8")
        return findings.told(findings.read(tool, path))

    def test_a_secret_is_told_by_its_place(self) -> None:
        found = {"RuleID": "jwt", "File": "api/.env", "StartLine": 3, "Commit": "0123456789", "Secret": "hidden", "Match": "hidden"}
        self.assertEqual(self.told("gitleaks", [found, found]), "1 found: jwt in api/.env:3 (commit 0123456)")

    def test_a_package_is_told_with_the_version_it_needs(self) -> None:
        package = {"PkgName": "lodash", "InstalledVersion": "4.17.0", "FixedVersion": "4.17.21", "VulnerabilityID": "CVE-1"}
        data = {"Results": [{"Target": "package-lock.json", "Vulnerabilities": [package]}, {"Target": "Dockerfile", "Misconfigurations": None}]}
        self.assertEqual(self.told("trivy", data), "1 found: lodash 4.17.0 needs 4.17.21 (CVE-1, package-lock.json)")

    def test_a_long_list_is_cut_and_counted(self) -> None:
        rows = [{"check_id": "js.lang.eval", "path": "/src/a.js", "start": {"line": line}} for line in range(6)]
        said = self.told("semgrep", {"results": rows})
        self.assertTrue(said.startswith("6 found: eval in a.js:0;"))
        self.assertTrue(said.endswith(" and 2 more"))

    def test_without_a_report_nothing_is_told(self) -> None:
        self.assertEqual(findings.told(findings.read("trivy", self.out / "none.json")), "")
        self.assertEqual(self.told("semgrep", ["odd"]), "")

    def test_a_linters_own_log_gives_its_first_trouble(self) -> None:
        logs = self.out / findings.LOGS
        logs.mkdir()
        (logs / "ERROR-TS.log").write_text("Results of TS linter\nSee documentation on https://example.com/ts\n\nCannot find config file\nmore: 1\n", encoding="utf-8")
        self.assertEqual(findings.lint_line(self.out, "TS"), "Cannot find config file")
        self.assertEqual(findings.lint_line(self.out, "PY"), "")


if __name__ == "__main__":
    unittest.main()
