"""Who made the commits: one row for each person, with a share of the work that adds up."""

from __future__ import annotations

import re
import unittest
from datetime import UTC, datetime

from app.modules.activity.history import Commit
from app.modules.activity.people import PeopleRules, contributors
from app.modules.activity.reader import RepoReader

RULES = PeopleRules(200, re.compile(r"\[bot\]"), lambda name: "anthropic" in name)


def commit(author: str, email: str, *, message: str = "feat: a", parents: int = 1, day: int = 2) -> Commit:
    at = datetime(2026, 3, day, 9, tzinfo=UTC)
    return Commit("a" * 40, parents, author, email, at, at, message)


def shares(*commits: Commit, rules: PeopleRules = RULES) -> dict[str, float]:
    return {one["name"]: one["share"] for one in contributors(commits, [(1, 0)] * len(commits), rules)["people"]}


class PeopleTest(unittest.TestCase):
    def test_the_largest_share_comes_first_and_all_add_up(self) -> None:
        found = shares(*[commit("One", "one@acme.com")], *[commit("Two", "two@acme.com")] * 3)
        self.assertEqual(found, {"Two": 0.75, "One": 0.25})

    def test_one_person_with_two_names_or_two_addresses_is_one(self) -> None:
        same = (commit("One", "one@acme.com"), commit("one-laptop", "ONE@acme.com"), commit(" ONE ", "one@home.net"))
        self.assertEqual(contributors(same, [(1, 0)] * 3, RULES)["peopleCount"], 1)
        hidden = (commit("one-code", "one@acme.com"), commit("One Person", "12+one-code@users.noreply.github.com"))
        self.assertEqual(len(shares(*hidden)), 1)

    def test_an_address_anybody_may_have_joins_nobody(self) -> None:
        for address in ("root@localhost", "you@example.com", "", "me@laptop.local"):
            with self.subTest(address):
                self.assertEqual(len(shares(commit("One", address), commit("Two", address))), 2)

    def test_people_who_worked_together_have_equal_parts(self) -> None:
        both = commit("One", "one@acme.com", message="feat: a\n\nCo-authored-by: Two <two@acme.com>\nCo-Authored-By: One <one@acme.com>")
        self.assertEqual(shares(both, commit("One", "one@acme.com")), {"One": 0.75, "Two": 0.25})

    def test_tools_and_bots_are_no_people(self) -> None:
        signed = commit("One", "one@acme.com", message="feat: a\n\nCo-authored-by: Helper <noreply@anthropic.com>")
        self.assertEqual(shares(signed, commit("dependabot[bot]", "49+dependabot[bot]@users.noreply.github.com")), {"One": 1.0})

    def test_who_only_merged_is_named_with_no_share(self) -> None:
        self.assertEqual(shares(commit("Lead", "lead@acme.com", parents=2), commit("One", "one@acme.com")), {"One": 1.0, "Lead": 0.0})
        self.assertEqual(shares(commit("Lead", "lead@acme.com", parents=2)), {"Lead": 0.0})

    def test_a_long_list_is_cut_but_counted(self) -> None:
        many = [commit(f"P{number}", f"p{number}@acme.com") for number in range(9)]
        found = contributors(many, [(1, 0)] * 9, PeopleRules(4, RULES.bots, RULES.is_tool))
        self.assertEqual((found["peopleCount"], len(found["people"])), (9, 4))

    def test_no_address_is_in_the_answer(self) -> None:
        self.assertNotIn("@", str(contributors([commit("", "one@acme.com")], [(1, 0)], RULES)))

    def test_the_rules_in_use_know_the_tools_and_the_bots(self) -> None:
        rules = RepoReader.from_files().history.people
        self.assertTrue(rules.is_tool("Claude Opus <noreply@anthropic.com>"))
        self.assertTrue(rules.bots.search("renovate[bot] <29139614+renovate[bot]@users.noreply.github.com>"))
        self.assertFalse(rules.bots.search("Robot Chowdhury <robot@acme.com>"))


if __name__ == "__main__":
    unittest.main()
