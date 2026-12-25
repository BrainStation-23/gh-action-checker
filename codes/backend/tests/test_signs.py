"""Whatever a module, its projects, the bands and the runs are called in the settings, the pages have a sign for it."""

from __future__ import annotations

import re
import unittest
from collections.abc import Iterator
from typing import Final

from app.contracts import Json
from app.settings import RESOURCES, ROOT
from app.support.reading import READER

FRONTEND: Final = ROOT / "codes" / "frontend"
SITE: Final[Json] = READER.yaml(RESOURCES / "config" / "site.yml")
NOT_A_MODULE: Final = "_template"


def _signs(found: object) -> Iterator[str]:
    """Every sign below a point of the settings. A pair of a list is [the word it is found by, its sign]."""
    if isinstance(found, dict):
        for one in found.values():
            yield from _signs(one)
    elif isinstance(found, list):
        yield from (sign for one in found for sign in _signs(one[-1] if isinstance(one, list) else one))
    else:
        yield str(found)


class SignsTest(unittest.TestCase):
    def test_every_module_has_its_sign(self) -> None:
        modules = {path.parent.name for path in (ROOT / "modules").glob("*/module.yml")} - {NOT_A_MODULE}
        self.assertLessEqual({*modules, "all"}, set(SITE["icons"]["modules"]))

    def test_no_project_goes_without_a_sign_or_a_colour(self) -> None:
        most = max(len(READER.yaml(path).get("projects") or {}) for path in (ROOT / "modules").glob("*/module.yml"))
        self.assertGreaterEqual(len(SITE["icons"]["projects"]), most)
        self.assertGreaterEqual(len(SITE["hues"]), most)

    def test_every_band_has_a_sign(self) -> None:
        tones = {band["tone"] for band in READER.yaml(ROOT / "config" / "scoring.yml")["bands"]}
        self.assertLessEqual(tones, set(SITE["icons"]["bands"]))

    def test_every_way_a_run_starts_has_a_sign(self) -> None:
        text = (ROOT / ".github" / "workflows" / "check-all.yml").read_text(encoding="utf-8")
        block = text.partition("\non:\n")[2].partition("\n\n")[0]
        starts = set(re.findall(r"^  (\w+):", block, re.MULTILINE))
        self.assertTrue(starts)
        self.assertLessEqual(starts, set(SITE["icons"]["events"]))

    def test_every_sign_is_drawn(self) -> None:
        drawn = set(re.findall(r'<symbol id="([^"]+)"', (FRONTEND / "src" / "sprite.svg").read_text(encoding="utf-8")))
        for sign in {*_signs(SITE["icons"]), *_signs(SITE["facts"])}:
            with self.subTest(sign):
                self.assertTrue((FRONTEND / "public" / sign[1:]).is_file() if sign.startswith("/") else sign in drawn)


if __name__ == "__main__":
    unittest.main()
