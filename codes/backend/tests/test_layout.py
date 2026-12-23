"""How a report's page is laid out: the widths of its columns, and the names of projects."""

from __future__ import annotations

import unittest
from typing import Final

from app.modules.reports.files.widths import Need, shared
from app.support.projects import project_name


def say(key: str, n: float = 0, name: str = "") -> str:
    return f"{key} {n:g} ({name})"


class Widths(unittest.TestCase):
    def test_columns_that_fit_are_stretched_over_the_page(self) -> None:
        self.assertEqual(shared([Need(10, 20), Need(10, 30)], 100), [40, 60])

    def test_a_tight_page_gives_each_its_longest_word_and_fills_the_rest(self) -> None:
        asked = [Need(20, 20), Need(30, 200), Need(10, 90)]
        widths = shared(asked, 120)
        assert widths is not None
        self.assertAlmostEqual(sum(widths), 120, places=1)
        for width, need in zip(widths, asked, strict=True):
            self.assertGreaterEqual(width, need.least)
            self.assertLessEqual(width, need.most + 0.01)

    def test_a_page_too_narrow_for_the_words_says_so(self) -> None:
        self.assertIsNone(shared([Need(60, 80), Need(60, 80)], 100))


class Projects(unittest.TestCase):
    MODULE: Final = {"projects": {"project-1": "Level 1: Leave, with a calendar", "project-2": "Level 2: Hiring (about 2 hours)"}}

    def test_a_project_is_named_by_its_number_and_short_name(self) -> None:
        self.assertEqual(project_name(say, self.MODULE, "project-1"), "project.n 1 (Leave)")
        self.assertEqual(project_name(say, self.MODULE, "project-2"), "project.n 2 (Hiring)")

    def test_a_project_the_module_does_not_list_has_no_number(self) -> None:
        self.assertEqual(project_name(say, self.MODULE, "extra"), "extra")
