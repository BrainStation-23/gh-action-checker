"""The words that tell who a person is: enough to hide everybody, and none that the site itself uses."""

from __future__ import annotations

import unittest

from app.enums import Veil
from app.modules.site.people import person_words
from app.settings import Settings, misread
from asking import ask
from little_site import little_site

TEXTS = {"nav.report": "Reports of the group", "tool": "Claude"}


def words(*names: str, repos: tuple[str, ...] = ()) -> list[str]:
    return person_words(names, repos, "acme/checker", TEXTS)


class VeilTest(unittest.TestCase):
    def test_each_part_of_a_name_and_the_code_tell_who_it_is(self) -> None:
        self.assertEqual(words("Md Alpha Beta (BS0001)"), ["alpha", "beta", "bs0001"])

    def test_what_stands_behind_the_code_is_about_the_work(self) -> None:
        self.assertEqual(words("Alpha (BS0001) second branch"), ["alpha", "bs0001"])

    def test_a_name_in_bangla_stays_whole(self) -> None:
        self.assertEqual(words("আলফা বিটা"), ["আলফা", "বিটা"])

    def test_an_account_and_a_repo_are_kept_as_they_are_written(self) -> None:
        self.assertEqual(words(repos=("Alpha-Dev/leave_app",)), ["alpha-dev", "leave_app"])

    def test_a_word_of_the_site_tells_nobody(self) -> None:
        self.assertEqual(words("Claude", "Alpha Group", repos=("acme/reports",)), ["alpha"])

    def test_who_made_the_commits_is_told_too(self) -> None:
        with little_site() as site:
            told = ask(site.app(""), "/api/site")[2]["people"]
        self.assertIn("শিক্ষার্থী", told)
        self.assertEqual(told, sorted(set(told)))

    def test_everything_is_hidden_until_someone_says_otherwise(self) -> None:
        for said, hidden in {"": tuple(Veil), "off": (), "person, date": (Veil.PERSON, Veil.DATE)}.items():
            with self.subTest(said):
                self.assertEqual(Settings.read({"HIDDEN": said}).hidden, hidden)

    def test_a_kind_written_wrong_hides_everything_and_is_told(self) -> None:
        self.assertEqual(Settings.read({"HIDDEN": "person,off"}).hidden, tuple(Veil))
        for said in ("persn", "branch commit"):
            with self.subTest(said):
                self.assertEqual(Settings.read({"HIDDEN": said}).hidden, tuple(Veil))
                self.assertTrue(misread({"HIDDEN": said}))


if __name__ == "__main__":
    unittest.main()
