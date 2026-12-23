"""The site as an app: what a browser asks before it installs one, and that every file it names is there."""

from __future__ import annotations

import re
import unittest

from app.enums import Lang
from app.settings import DIST, Settings
from app.support.answers import Texts
from app.web import SHORTCUTS, install_card

PAGES = DIST.parent


class InstallTest(unittest.TestCase):
    def test_it_has_what_a_browser_needs_to_install_it(self) -> None:
        for lang in Lang:
            card = install_card(Texts(Settings.read({"APP_NAME": "Checker"})), lang)
            with self.subTest(lang=lang):
                self.assertEqual((card["name"], card["id"], card["start_url"], card["display"]), ("Checker", "/", "/", "standalone"))
                self.assertLessEqual({("192x192", "any"), ("512x512", "any"), ("512x512", "maskable")}, {(icon["sizes"], icon["purpose"]) for icon in card["icons"]})
                self.assertTrue(all(one["name"] for one in card["shortcuts"]) and card["description"])

    def test_every_icon_is_there_in_the_size_it_says(self) -> None:
        for icon in install_card(Texts(Settings.read({})), Lang.EN)["icons"]:
            data = (PAGES / "public" / icon["src"].strip("/")).read_bytes()
            width, height = (int.from_bytes(data[at : at + 4], "big") for at in (16, 20))
            self.assertEqual(f"{width}x{height}", icon["sizes"], icon["src"])

    def test_every_shortcut_is_a_page(self) -> None:
        pages = re.findall(r"^  (\w+): page\(", (PAGES / "src" / "app" / "routes.tsx").read_text(encoding="utf-8"), re.MULTILINE)
        self.assertLessEqual(set(SHORTCUTS), set(pages))


if __name__ == "__main__":
    unittest.main()
