"""The one list of languages: each is described, and nothing else in the code says how one is written."""

from __future__ import annotations

import unittest
from unittest.mock import patch

from app.enums import Lang
from app.settings import RESOURCES
from app.support import locales
from app.support.locales import language, numerals
from app.support.reading import files_changed
from app.support.tech import catalogue

NEEDED = {"name", "switch", "locale", "compact", "filler", "scale"}


class LocalesTest(unittest.TestCase):
    def test_every_language_is_described_and_has_its_words(self) -> None:
        for lang in Lang:
            with self.subTest(lang=lang):
                self.assertLessEqual(NEEDED, set(language(lang)))
                self.assertTrue((RESOURCES / "lang" / f"{lang}.json").is_file())
                self.assertTrue((RESOURCES / "lang" / f"outage.{lang}.json").is_file())

    def test_a_number_wears_the_digits_of_its_language(self) -> None:
        self.assertEqual(numerals(Lang.EN, "12.5%"), "12.5%")
        self.assertEqual(numerals(Lang.BN, "12.5%"), "১২.৫%")

    def test_the_digits_stay_ours_when_the_file_is_lost(self) -> None:
        self.addCleanup(files_changed)
        with patch.object(locales, "FILE", RESOURCES / "config" / "nothing.yml"):
            files_changed()
            self.assertEqual(numerals(Lang.BN, "12"), "12")

    def test_a_technology_is_found_by_its_name_in_either_language(self) -> None:
        english, bangla = catalogue(Lang.EN)["node"], catalogue(Lang.BN)["node"]
        self.assertEqual((english["name"], english["also"]), (bangla["also"], bangla["name"]))
