"""A name says what it holds. Two letters are enough only for a place on a page and for whole short words."""

from __future__ import annotations

import ast
import unittest
from collections.abc import Iterator
from pathlib import Path
from typing import Final

APP: Final = Path(__file__).parents[1] / "app"
SHORT: Final = frozenset({"_", "__", "x", "y", "id", "to", "on", "of", "by", "up", "no", "ai", "ci", "na", "md", "en", "bn"})
GIVEN: Final = frozenset({"q", "n", "fp"})
"""Set from outside: a word of the address, the number in a text, Python's own name for an answer."""


def _names(tree: ast.AST) -> Iterator[tuple[str, int]]:
    for node in ast.walk(tree):
        if isinstance(node, ast.arg):
            yield node.arg, node.lineno
        elif isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store):
            yield node.id, node.lineno
        elif isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef | ast.ClassDef):
            yield node.name, node.lineno


class Names(unittest.TestCase):
    def test_every_name_is_a_word(self) -> None:
        short = [
            f"{path.relative_to(APP)}:{line} {name}"
            for path in APP.rglob("*.py")
            for name, line in _names(ast.parse(path.read_text()))
            if len(name.strip("_")) < 3 and name.strip("_").lower() not in SHORT | GIVEN and name not in SHORT
        ]
        self.assertEqual(short, [])


if __name__ == "__main__":
    unittest.main()
