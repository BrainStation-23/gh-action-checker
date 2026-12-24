"""The page that tells how a run works: every rule has a result, a number that is in force, and its Bangla."""

from __future__ import annotations

import re
import unittest
from typing import Final
from unittest import mock

import config
from app.contracts import Json
from app.enums import Status
from app.modules.site.how import _limits, stops_with_parts
from app.settings import RESOURCES
from app.support.answers import words
from app.support.reading import READER

SCORING: Final[Json] = {"items": [{"key": "aidlc", "marks": 15}]}
HOLE: Final = re.compile(r"\{(\w+)\}")


class HowTest(unittest.TestCase):
    def setUp(self) -> None:
        self.stops = stops_with_parts({}, SCORING, {}, {})
        self.parts = [part for stop in self.stops.values() for part in stop["parts"]]

    def starts(self, cron: str) -> list[str]:
        with mock.patch("app.modules.site.how.schedule", return_value=cron):
            return [part["by"] for part in stops_with_parts({}, SCORING, {}, {})["trigger"]["parts"]]

    def test_the_clock_is_a_way_to_start_only_while_there_is_a_schedule(self) -> None:
        self.assertIn("schedule", self.starts("0 18 * * 0"))
        self.assertNotIn("schedule", self.starts(""))
        self.assertGreater(len(self.starts("")), 0)

    def test_every_rule_is_a_result_or_a_note(self) -> None:
        self.assertLessEqual({rule["key"] for part in self.parts for rule in part["rules"]}, {*Status, "note"})

    def test_every_number_in_the_words_comes_from_a_setting(self) -> None:
        known = config.load()[0]
        for stop in READER.yaml(RESOURCES / "config" / "how.yml")["stops"].values():
            for part in stop["parts"]:
                self.assertLessEqual(set(part.get("limits", {}).values()), set(known), part["name"])
        for part in self.parts:
            said = [part["text"], *(one["text"] for one in (*part["rules"], *part["points"]))]
            asked = {name for text in said for name in HOLE.findall(text)} - {"points", "app", "host", "ci"}
            self.assertLessEqual(asked, set(part["limits"]), part["name"])

    def test_a_limit_names_the_modules_only_where_they_differ(self) -> None:
        kept = [("One", {"MOST": "3"}), ("Two", {"MOST": "8"}), ("Three", {"MOST": "3"})]
        self.assertEqual(_limits("MOST", "5", kept), [{"value": 3, "of": ["One", "Three"]}, {"value": 8, "of": ["Two"]}])
        self.assertEqual(_limits("MOST", "5", kept[:1]), [{"value": 3, "of": []}])
        self.assertEqual(_limits("MOST", "5", []), [{"value": 5, "of": []}])

    def test_a_list_counts_as_many_as_it_holds(self) -> None:
        documents = next(part for part in self.parts if part["points"])
        self.assertEqual(documents["limits"]["files"], [{"value": len(config.load()[0]["AIDLC_FILES_CODE"].split(",")), "of": []}])
        self.assertEqual(documents["items"], {"aidlc": 15})

    def test_every_rule_has_its_bangla(self) -> None:
        known = words("bn.text")
        drawn = READER.yaml(RESOURCES / "config" / "how.yml")["stops"].values()
        said = [text for stop in drawn for part in stop["parts"] for rule in part.get("rules", ()) for text in rule.values()]
        said += [text for stop in drawn for part in stop["parts"] for pair in part.get("points", {}).items() for text in pair]
        self.assertEqual([text for text in said if text not in known], [])
