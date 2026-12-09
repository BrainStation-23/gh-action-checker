"""Finds coverage reports in a repo and returns line coverage: lcov, Cobertura (Python, .NET, many JS tools),
JaCoCo (Java, Kotlin, Android), Clover (PHP, Jest), OpenCover (.NET) and Go cover profiles."""

from __future__ import annotations

import os
import re
import sys
from pathlib import Path
from xml.etree import ElementTree

SKIP = {"node_modules", ".git", "Pods", "vendor", ".gradle", "megalinter-reports"}
XML_NAMES = re.compile(r"(coverage.*\.xml|cobertura.*\.xml|jacoco.*\.xml|clover\.xml|.*opencover.*\.xml)$", re.IGNORECASE)
Pair = tuple[int, int]


def _lcov(path: Path) -> Pair:
    found = hit = 0
    for line in path.read_text(errors="replace").splitlines():
        if line.startswith("LF:"):
            found += int(line[3:] or 0)
        elif line.startswith("LH:"):
            hit += int(line[3:] or 0)
    return hit, found


def _go(path: Path) -> Pair:
    blocks: dict[str, tuple[int, bool]] = {}
    for line in path.read_text(errors="replace").splitlines()[1:]:
        parts = line.rsplit(" ", 2)
        if len(parts) != 3:
            continue
        block, statements, count = parts
        before = blocks.get(block, (0, False))
        blocks[block] = (int(statements), before[1] or int(count) > 0)
    total = sum(statements for statements, _ in blocks.values())
    return sum(statements for statements, hit in blocks.values() if hit), total


def _counter(element: ElementTree.Element | None, covered: str, total: str) -> Pair:
    if element is None:
        return 0, 0
    return int(float(element.get(covered, 0))), int(float(element.get(total, 0)))


MAX_XML_BYTES = 64 * 1024 * 1024


def parse_xml(path: Path) -> ElementTree.Element:
    """Parses a report the learner's repo produced. Such files are untrusted: anything declaring a DTD or entities
    (the way to entity-expansion and external-entity attacks) or larger than 64 MB is refused."""
    if path.stat().st_size > MAX_XML_BYTES:
        raise ValueError(f"{path.name} is larger than {MAX_XML_BYTES} bytes")
    data = path.read_bytes()
    if b"<!DOCTYPE" in data or b"<!ENTITY" in data:
        raise ValueError(f"{path.name} declares a DTD or entities")
    return ElementTree.fromstring(data)  # nosec B314 - DTDs and entities refused above


def _xml(path: Path) -> Pair:
    root = parse_xml(path)
    if root.tag == "CoverageSession":
        return _counter(root.find("Summary"), "visitedSequencePoints", "numSequencePoints")
    if root.tag == "report":
        for counter in root.findall("counter"):
            if counter.get("type") == "LINE":
                missed, covered = int(counter.get("missed", 0)), int(counter.get("covered", 0))
                return covered, missed + covered
        return 0, 0
    if root.tag == "coverage" and root.get("lines-valid") is not None:
        return _counter(root, "lines-covered", "lines-valid")
    if root.tag == "coverage":
        return _counter(root.find("project/metrics"), "coveredstatements", "statements")
    return 0, 0


def _measure(path: Path) -> Pair:
    try:
        if path.name == "lcov.info":
            return _lcov(path)
        if path.name == "coverage.out":
            return _go(path)
        return _xml(path)
    except (OSError, ValueError, ElementTree.ParseError):
        return 0, 0


def reports(root: Path) -> list[Path]:
    found = []
    for folder, children, files in os.walk(root):
        children[:] = [child for child in children if child not in SKIP]
        for name in files:
            if name in {"lcov.info", "coverage.out"} or XML_NAMES.match(name):
                found.append(Path(folder) / name)
    return sorted(found)


def line_coverage(root: Path) -> tuple[float | None, list[Path]]:
    """Percent of lines covered over every report found, or None when there is none with lines in it."""
    files = reports(root)
    hit = total = 0
    for path in files:
        covered, lines = _measure(path)
        hit += covered
        total += lines
    return (round(100 * hit / total, 1) if total else None), files


if __name__ == "__main__":
    base = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    for found in reports(base):
        print(found.relative_to(base))
