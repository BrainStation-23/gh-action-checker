"""Reads how many tests passed, failed and were skipped from a test run's output, for every supported stack.
JUnit XML reports (Gradle, Maven, pytest --junitxml and others) are the fallback when the output says nothing.
None when nothing recognisable was printed or written; a command that ended well then counts as one that ran no test.
"""

from __future__ import annotations

import collections
import re
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from xml.etree import ElementTree

import rules
from causes import COLOUR
from coverage import parse_xml

SKIPPED_FOLDERS = rules.skip_folders("test_reports")


@dataclass
class Counts:
    passed: int = 0
    failed: int = 0
    skipped: int = 0

    @property
    def total(self) -> int:
        return self.passed + self.failed + self.skipped

    def text(self) -> str:
        return f"{self.passed} passed, {self.failed} failed, {self.skipped} skipped"


def _number(match: re.Match[str] | None, group: str) -> int:
    if match is None or match.group(group) is None:
        return 0
    return int(match.group(group))


def _last(pattern: str, output: str) -> re.Match[str] | None:
    found = list(re.finditer(pattern, output, re.MULTILINE))
    return found[-1] if found else None


def _added(pattern: str, output: str) -> collections.Counter[str]:
    """The numbers of every summary line by their word: one command can run a tool twice, for the API and for the web."""
    found: collections.Counter[str] = collections.Counter()
    for line in re.finditer(pattern, output, re.MULTILINE):
        found.update({word: int(number) for number, word in re.findall(r"(\d+) (\w+)", line.group("line"))})
    return found


def _jest(output: str) -> Counts | None:
    words = _added(r"^Tests:\s+(?P<line>.*)\d+ total", output)
    return Counts(words["passed"], words["failed"], words["skipped"] + words["todo"]) if words else None


def _vitest(output: str) -> Counts | None:
    words = _added(r"^\s*Tests\s+(?P<line>.*)\(\d+\)", output)
    return Counts(words["passed"], words["failed"], words["skipped"] + words["todo"]) if words else None


def _pytest(output: str) -> Counts | None:
    words = _added(r"^(?:=+ )?(?P<line>\d+ (?:passed|failed|error)[^=\n]*?) in [\d.]+s", output)
    failed = words["failed"] + words["error"] + words["errors"]
    return Counts(words["passed"], failed, words["skipped"] + words["xfailed"]) if words else None


def _dotnet(output: str) -> Counts | None:
    rows = re.findall(r"Failed:\s+(\d+), Passed:\s+(\d+), Skipped:\s+(\d+), Total:\s+\d+", output)
    # The newer test platform and the terminal logger end with one summary of their own.
    rows = rows or re.findall(r"^\s*(?:Test summary: )?total: \d+,?\s+failed: (\d+),?\s+succeeded: (\d+),?\s+skipped: (\d+)", output, re.MULTILINE)
    if not rows:
        return None
    return Counts(sum(int(row[1]) for row in rows), sum(int(row[0]) for row in rows), sum(int(row[2]) for row in rows))


def _phpunit(output: str) -> Counts | None:
    ok = _last(r"^OK \((?P<tests>\d+) tests?", output)
    if ok:
        return Counts(passed=_number(ok, "tests"))
    line = _last(r"^Tests: (?P<tests>\d+), Assertions: \d+(?P<rest>.*)$", output)
    if line is None:
        return None
    rest = {word: int(number) for word, number in re.findall(r"(\w+): (\d+)", line.group("rest"))}
    failed = rest.get("Failures", 0) + rest.get("Errors", 0)
    skipped = rest.get("Skipped", 0) + rest.get("Incomplete", 0)
    return Counts(_number(line, "tests") - failed - skipped, failed, skipped)


def _cargo(output: str) -> Counts | None:
    rows = re.findall(r"test result: \w+\. (\d+) passed; (\d+) failed; (\d+) ignored", output)
    if not rows:
        return None
    return Counts(sum(int(row[0]) for row in rows), sum(int(row[1]) for row in rows), sum(int(row[2]) for row in rows))


def _go(output: str) -> Counts | None:
    cases = {state: len(re.findall(rf"^\s*--- {state}:", output, re.MULTILINE)) for state in ("PASS", "FAIL", "SKIP")}
    if sum(cases.values()):
        return Counts(cases["PASS"], cases["FAIL"], cases["SKIP"])
    # The time or "(cached)" after the package tells these lines from other tools' "ok 1 - name" and "FAIL a.test.ts".
    passed = len(re.findall(r"^ok\s+\S+\s+(?:[\d.]+s|\(cached\))(?!.*\[no tests to run\])", output, re.MULTILINE))
    failed = len(re.findall(r"^FAIL\s+\S+\s+(?:[\d.]+s\s*$|\[)", output, re.MULTILINE))
    if passed + failed == 0:
        return None
    return Counts(passed, failed)


def _maven(output: str) -> Counts | None:
    """One summary for each module; the line of a single class goes on with its time."""
    rows = re.findall(r"Tests run: (\d+), Failures: (\d+), Errors: (\d+), Skipped: (\d+)$", output, re.MULTILINE)
    if not rows:
        return None
    run, failures, errors, skipped = (sum(int(row[place]) for row in rows) for place in range(4))
    return Counts(run - failures - errors - skipped, failures + errors, skipped)


def _flutter(output: str) -> Counts | None:
    line = _last(r"\+(?P<passed>\d+)(?: ~(?P<skipped>\d+))?(?: -(?P<failed>\d+))?: (?:All tests passed|Some tests failed)",
                 output)
    if line is None:
        return None
    return Counts(_number(line, "passed"), _number(line, "failed"), _number(line, "skipped"))


def _playwright(output: str) -> Counts | None:
    words = _added(r"^\s+(?P<line>\d+ (?:passed|failed|flaky|skipped))\b", output)
    return Counts(words["passed"] + words["flaky"], words["failed"], words["skipped"]) if words else None


def _cypress(output: str) -> Counts | None:
    sums = {word: sum(int(number) for number in re.findall(rf"{word}:\s+(\d+)", output))
            for word in ("Passing", "Failing", "Pending", "Skipped")}
    if not any(sums.values()):
        return None
    return Counts(sums["Passing"], sums["Failing"], sums["Pending"] + sums["Skipped"])


def _xcode(output: str) -> Counts | None:
    line = _last(r"Executed (?P<run>\d+) tests?, with (?P<fail>\d+) failures?", output)
    if line is None:
        return None
    return Counts(_number(line, "run") - _number(line, "fail"), _number(line, "fail"))


def _karma(output: str) -> Counts | None:
    line = _last(r"Executed (?P<done>\d+) of \d+(?P<rest>.*)$", output)
    if line is None:
        return None
    failed = _number(re.search(r"\((?P<fail>\d+) FAILED\)", line.group("rest")), "fail")
    skipped = _number(re.search(r"skipped (?P<skip>\d+)", line.group("rest")), "skip")
    return Counts(_number(line, "done") - failed, failed, skipped)


def _node(output: str) -> Counts | None:
    """Node's own runner (node --test) ends every run with a line for each count."""
    sums = {word: sum(int(number) for number in re.findall(rf"^(?:ℹ|#) {word} (\d+)\s*$", output, re.MULTILINE))
            for word in ("pass", "fail", "cancelled", "skipped", "todo")}
    if not any(sums.values()):
        return None
    return Counts(sums["pass"], sums["fail"] + sums["cancelled"], sums["skipped"] + sums["todo"])


def _unittest(output: str) -> Counts | None:
    """Python's own runner, which Django's `manage.py test` uses too."""
    rows = re.findall(r"^Ran (\d+) tests? in [\d.]+s\s+(?:OK|FAILED)(?: \((.*)\))?", output, re.MULTILINE)
    if not rows:
        return None
    words: collections.Counter[str] = collections.Counter()
    for _, rest in rows:
        words.update({word: int(number) for word, number in re.findall(r"(\w+)=(\d+)", rest)})
    failed, skipped = words["failures"] + words["errors"], words["skipped"]
    return Counts(sum(int(ran) for ran, _ in rows) - failed - skipped, failed, skipped)


def _mocha(output: str) -> Counts | None:
    """Cypress prints these lines too, beside its own table."""
    if "Passing:" in output:
        return None
    words = _added(r"^\s+(?P<line>\d+ (?:passing|failing|pending))\b", output)
    return Counts(words["passing"], words["failing"], words["pending"]) if words else None


def _jasmine(output: str) -> Counts | None:
    rows = re.findall(r"^(\d+) specs?, (\d+) failures?(?:, (\d+) pending)?", output, re.MULTILINE)
    if not rows:
        return None
    ran, failed, pending = (sum(int(row[place] or 0) for row in rows) for place in range(3))
    return Counts(ran - failed - pending, failed, pending)


def _pest(output: str) -> Counts | None:
    words = _added(r"^\s*Tests:\s+(?P<line>.*?)\(\d+ assertions?\)", output)
    return Counts(words["passed"], words["failed"], words["skipped"] + words["todo"] + words["incomplete"]) if words else None


def _bun(output: str) -> Counts | None:
    words = _added(r"^\s*(?P<line>\d+ (?:pass|fail|skip|todo))$", output)
    return Counts(words["pass"], words["fail"], words["skip"] + words["todo"]) if words else None


def _swift(output: str) -> Counts | None:
    """Swift Testing; Xcode's older runner then says it executed 0 tests."""
    rows = re.findall(r"Test run with (\d+) tests?.*? (?:passed|failed) after [\d.]+ seconds(?: with (\d+) issues?)?", output)
    if not rows:
        return None
    ran, issues = (sum(int(row[place] or 0) for row in rows) for place in range(2))
    failed = min(ran, issues)
    return Counts(ran - failed, failed)


PARSERS: tuple[Callable[[str], Counts | None], ...] = (
    _jest, _vitest, _pytest, _dotnet, _phpunit, _cargo, _maven, _flutter, _playwright, _cypress, _xcode, _karma, _go, _node,
    _unittest, _mocha, _jasmine, _pest, _bun, _swift,
)


def _junit_file(path: Path) -> Counts | None:
    counts = Counts()
    try:
        root = parse_xml(path)
        suites = [root] if root.tag == "testsuite" else root.findall("testsuite")
        for suite in suites:
            tests = int(suite.get("tests", 0))
            failed = int(suite.get("failures", 0)) + int(suite.get("errors", 0))
            skipped = int(suite.get("skipped", 0) or suite.get("disabled", 0))
            counts.passed += tests - failed - skipped
            counts.failed += failed
            counts.skipped += skipped
    except (OSError, ValueError, ElementTree.ParseError):
        return None
    return counts if suites else None


def from_junit(folder: Path, since: float) -> Counts | None:
    """Sums JUnit XML reports written in the folder after `since` (the run's start time)."""
    total, found = Counts(), False
    for path in folder.rglob("*.xml"):
        if SKIPPED_FOLDERS & set(path.parts) or path.stat().st_mtime < since:
            continue
        if not (path.name.startswith("TEST-") or "test-results" in path.parts or "junit" in path.name.lower()):
            continue
        counts = _junit_file(path)
        if counts is None:
            continue
        found = True
        total.passed, total.failed, total.skipped = (total.passed + counts.passed, total.failed + counts.failed,
                                                     total.skipped + counts.skipped)
    return total if found else None


def counts_of(output: str, folder: Path, since: float) -> Counts | None:
    plain = COLOUR.sub("", output)
    found = [counts for parser in PARSERS if (counts := parser(plain)) is not None and counts.total]
    if not found:
        return from_junit(folder, since)
    return Counts(*(sum(getattr(counts, key) for counts in found) for key in ("passed", "failed", "skipped")))
