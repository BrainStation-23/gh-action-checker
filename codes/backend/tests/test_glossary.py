"""Every technology and AI tool the pages can name is explained, in both languages."""

from __future__ import annotations

import unittest

import yaml

from app.enums import Lang
from app.settings import RESOURCES
from app.support.glossary import glossary
from app.support.tech import catalogue


class GlossaryTest(unittest.TestCase):
    def test_explains_every_technology_and_tool(self) -> None:
        tools = yaml.safe_load((RESOURCES / "config" / "ai-tools.yml").read_text(encoding="utf-8"))["tools"]
        for lang in Lang:
            known = {one["key"] for one in glossary(lang)}
            self.assertEqual(set(catalogue(lang)) - known, set(), lang)
            self.assertEqual(set(tools) - known, {"aidlc", "bmad"}, "these two are in config/site/glossary.json")

    def test_a_page_gets_the_lines_of_what_it_shows(self) -> None:
        known = {one["key"] for one in glossary(Lang.EN, ["redis", "unheard-of"])}
        self.assertEqual(known & set(catalogue(Lang.EN)), {"redis"})
        self.assertIn("commit", known)

    def test_a_line_is_short_and_written_in_its_language(self) -> None:
        for lang in Lang:
            for one in glossary(lang):
                with self.subTest(one["key"], lang=lang):
                    self.assertLess(len(one["what"]), 200)
                    self.assertEqual(any("ঀ" <= letter <= "৿" for letter in one["what"]), lang is Lang.BN)


if __name__ == "__main__":
    unittest.main()
