"""While a page hides who people are, no file about them is made: the server says no itself, whatever the page does."""

from __future__ import annotations

import unittest
from dataclasses import replace
from typing import Any, ClassVar, Final

from api_examples import send
from app.enums import Veil
from app.settings import NOTHING, Settings
from app.shown import shown_to
from fastapi import HTTPException
from little_site import little_site
from starlette.requests import Request

ABOUT_PEOPLE: Final = (
    "/api/reports/learners/file.csv",
    "/api/reports/commits/file.xlsx?group=kind&measure=added",
    "/api/digests/group/file.md",
    "/api/digests/student/file.json?of=learner-1",
    "/api/bundle/file.json?names=learners,ai",
    "/api/documents/results/file.md",
)
ABOUT_NO_ONE: Final = ("/api/documents/questions/file.md", "/api/documents/instructions/file.md")


def saying(address: str, *kinds: str) -> str:
    """The address as a page that hides these kinds asks for it."""
    said = "&".join(f"unseen={kind}" for kind in kinds)
    return f"{address}{'&' if '?' in address else '?'}{said}"


class FileTest(unittest.TestCase):
    app: ClassVar[Any]

    @classmethod
    def setUpClass(cls) -> None:
        cls.app = cls.enterClassContext(little_site()).app("")

    def status(self, address: str) -> int:
        status: int = send(self.app, "get", address, {}).status
        return status

    def test_no_file_about_people_while_anything_is_hidden(self) -> None:
        for address in ABOUT_PEOPLE:
            for said in (("person",), ("date",), ("branch", "commit"), (NOTHING, "person"), ("nonsense",), ("",), ()):
                with self.subTest(address, said=said):
                    self.assertEqual(self.status(saying(address, *said)), 403)

    def test_the_file_is_made_for_who_hides_nothing(self) -> None:
        for address in ABOUT_PEOPLE:
            with self.subTest(address):
                self.assertEqual(self.status(saying(address, NOTHING)), 200)

    def test_a_file_about_no_one_is_always_made(self) -> None:
        for address in ABOUT_NO_ONE:
            with self.subTest(address):
                self.assertEqual(self.status(saying(address, *Veil)), 200)

    def test_the_question_loses_nothing_but_what_is_hidden(self) -> None:
        self.assertEqual(self.status("/api/reports/learners/file.csv?unseen=off&is.nothing=one"), 422)
        self.assertEqual(self.status("/api/digests/student/file.md?unseen=off&of=nobody"), 404)
        self.assertEqual(self.status("/api/reports/learners?unseen=off"), 200)


class SettingTest(unittest.TestCase):
    def asked(self, hidden: tuple[Veil, ...], query: bytes) -> list[tuple[str, str]]:
        settings = replace(Settings.read({}), hidden=hidden)
        return list(shown_to(settings)(Request({"type": "http", "query_string": query, "headers": []})))

    def test_who_says_nothing_gets_what_the_site_was_set_to(self) -> None:
        self.assertEqual(self.asked((), b"q=one"), [("q", "one")])
        with self.assertRaises(HTTPException):
            self.asked((Veil.DATE,), b"q=one")

    def test_the_reader_has_the_last_word(self) -> None:
        self.assertEqual(self.asked(tuple(Veil), b"q=one&unseen=off"), [("q", "one")])
        with self.assertRaises(HTTPException):
            self.asked((), b"unseen=person")


if __name__ == "__main__":
    unittest.main()
