"""The results and the question paper as files: every kind opens, in both languages, and says only what was asked."""

from __future__ import annotations

import io
import re
import unittest
import zipfile
from datetime import UTC, datetime
from typing import Any, ClassVar

from api_examples import send
from app.api_documents import _moment
from app.contracts import BadQuestion, Json
from app.enums import DocumentFormat, DocumentName, Lang, Missing
from app.modules.reports.documents.calendar import LONGEST, calendar
from app.modules.reports.documents.everyone import joined
from app.modules.reports.documents.files import WRITES
from app.modules.reports.documents.model import Document, Grid, Item, Split, Tab, Text
from app.settings import Settings
from app.support.answers import Texts
from app.support.say import Say
from little_site import little_site

STARTS: dict[DocumentFormat, bytes] = {
    DocumentFormat.PDF: b"%PDF-",
    DocumentFormat.DOCX: b"PK",
    DocumentFormat.XLSX: b"PK",
    DocumentFormat.HTML: b"<!doctype html>",
    DocumentFormat.MD: b"# ",
    DocumentFormat.TXT: b"\xef\xbb\xbf",
}
BANGLA = re.compile("[\u0985-\u09b9]")
TEXTS = Texts(Settings.read({}))
ENGLISH, OTHER = Say(TEXTS(Lang.EN), Lang.EN), Say(TEXTS(Lang.BN), Lang.BN)
MADE = datetime(2026, 12, 24, 9, tzinfo=UTC)


def told(form: DocumentFormat, body: bytes) -> str:
    """What a file says, where that can be read without the program it is for."""
    if form in {DocumentFormat.DOCX, DocumentFormat.XLSX}:
        packed = zipfile.ZipFile(io.BytesIO(body))
        return "".join(packed.read(name).decode() for name in packed.namelist() if name.endswith(".xml"))
    return "" if form == DocumentFormat.PDF else body.decode("utf-8-sig")


class AskedTest(unittest.TestCase):
    site: ClassVar[Any]
    app: ClassVar[Any]

    @classmethod
    def setUpClass(cls) -> None:
        cls.site = cls.enterClassContext(little_site())
        cls.app = cls.site.app("")

    def ask(self, path: str) -> Any:
        return send(self.app, "get", f"/api/documents/{path}{'&' if '?' in path else '?'}unseen=off", {})

    def test_every_file_opens_in_both_languages(self) -> None:
        for name in DocumentName:
            for form in DocumentFormat:
                for lang in Lang:
                    with self.subTest(name=name, form=form, lang=lang):
                        reply = self.ask(f"{name}/file.{form}?lang={lang}")
                        self.assertEqual(reply.status, 200)
                        self.assertTrue(reply.body.startswith(STARTS[form]), reply.body[:20])
                        text = told(form, reply.body)
                        self.assertNotIn("\ufffd", text)
                        self.assertEqual(bool(BANGLA.search(text)), lang == Lang.BN and form != DocumentFormat.PDF)

    def test_only_those_who_were_asked_for_are_in_it_and_in_that_order(self) -> None:
        both = self.ask("results/file.md?of=learner-2,learner-1,learner-2").body.decode()
        self.assertLess(both.index("acme/two"), both.index("acme/one"))
        self.assertEqual(both.count("acme/two"), 1)
        self.assertNotIn("acme/two", self.ask("results/file.md?of=learner-1").body.decode())

    def test_what_is_not_there_is_refused(self) -> None:
        asked = {"results/file.md?of=nobody": 404, "results/file.md?module=gone": 404, "questions/file.md?of=gone": 404, "results/file.exe": 422, "gone/file.md": 422}
        asked |= {"questions/file.md?until=soon": 422, "deadline.ics?until=": 422, "deadline.ics": 422, "deadline.ics?until=2027-01-10&module=gone": 404}
        for path, status in asked.items():
            with self.subTest(path):
                self.assertEqual(self.ask(path).status, status)

    def test_the_deadline_is_a_calendar_file(self) -> None:
        reply = self.ask("deadline.ics?until=2027-01-10T18:00:00Z&lang=bn")
        self.assertIn("DTSTART:20270110T180000Z\r\n", reply.body.decode())
        self.assertTrue(reply.body.endswith(b"END:VCALENDAR\r\n"))


class CalendarTest(unittest.TestCase):
    def test_a_line_is_cut_by_bytes_and_never_inside_a_letter(self) -> None:
        title = "ছুটির আবেদন, ক্যালেন্ডার; সহ " * 8
        body = calendar(title, MADE, ["এক", "দুই\\"])
        lines = body.split(b"\r\n")
        self.assertLessEqual(max(map(len, lines)), LONGEST + 1)
        for line in lines:
            line.decode()
        whole = body.decode().replace("\r\n ", "")
        self.assertIn(f"SUMMARY:{title.replace(',', '\\,').replace(';', '\\;')}\r\n", whole)
        self.assertIn("DESCRIPTION:এক\\nদুই\\\\\r\n", whole)

    def test_a_moment_that_is_none_is_refused(self) -> None:
        self.assertEqual(_moment(""), "")
        for wrong in ("soon", "2027-13-01", "0001-01-01T00:00+14:00", "2027-01-10T18:00 06:00"):
            with self.subTest(wrong), self.assertRaises(BadQuestion):
                _moment(wrong)


class WritersTest(unittest.TestCase):
    """Text from a learner's repo stays text in every kind of file."""

    RAW = '=HYPERLINK("x") <script>alert(1)</script> | *a* & ক্ষুদ্র'

    def write(self, form: DocumentFormat) -> str:
        blocks = [Text("meta", self.RAW), Text("h1", self.RAW), Text("code", f"  {self.RAW}\n\nend"), Item("1.", self.RAW, self.RAW), Split()]
        grid = Grid(["a", "b"], [[self.RAW, self.RAW]] * 60)
        page = Document("one", self.RAW, [*blocks, Text("h3", "h"), grid], [Tab("a/b:c", ["a", "b"], [[self.RAW, 1.5], ["", None]], (10, 10))])
        return told(form, WRITES[form](page, OTHER, MADE))

    def test_each_kind_keeps_it_as_text(self) -> None:
        self.assertNotIn("<script>", self.write(DocumentFormat.HTML))
        self.assertNotIn("<script>", self.write(DocumentFormat.DOCX))
        self.assertNotIn("<f>", self.write(DocumentFormat.XLSX), "no formula is made of it")
        self.assertIn(r"\<script\>alert(1)\</script\> \| \*a\*", self.write(DocumentFormat.MD))
        self.assertIn("ক্ষুদ্র", self.write(DocumentFormat.TXT))
        self.write(DocumentFormat.PDF)


def learner(module: str, name: str, percent: float, *, passed: bool) -> Json:
    return {
        "id": f"{module}--{name}",
        "name": name,
        "project": "p",
        "stacks": [],
        "passed": passed,
        "needs": [] if passed else ["Tests"],
        "earned": percent,
        "total": 100,
        "percent": percent,
        "band": "",
        "marks": [],
        "checks": {"test": {"items": [{"name": "api", "status": "pass"}]}},
    }


def module(key: str, week: str, *learners: Json) -> Json:
    scoring = {"statuses": {"na": {"title": "n"}}, "bands": [{"min": 80, "title": "High"}, {"min": 0, "title": "Low"}], "categories": {}, "items": []}
    return {"key": key, "title": key.upper(), "week": week, "projects": {}, "updated": "2026-12-01T00:00:00Z", "learners": list(learners), "scoring": scoring}


class EveryoneTest(unittest.TestCase):
    def setUp(self) -> None:
        self.modules = [module("b", "Week 10", learner("b", "ann", 60, passed=False)), module("a", "Week 2", learner("a", "ann", 90, passed=True), learner("a", "bob", 80, passed=True))]

    def test_a_person_is_one_row_with_a_mark_for_each_module(self) -> None:
        found = joined(self.modules, Missing.OUT, ENGLISH)
        assert found
        self.assertEqual([item["key"] for item in found["scoring"]["items"]], ["a", "b"], "by week")
        ann, bob = found["learners"]
        self.assertEqual((ann["percent"], ann["needs"], ann["band"], ann["ids"]), (75, ["B"], "Low", ["a--ann", "b--ann"]))
        self.assertEqual((bob["percent"], bob["passed"], bob["total"]), (80, True, 100))

    def test_a_module_left_undone_can_count_as_nothing(self) -> None:
        found = joined(self.modules, Missing.ZERO, ENGLISH)
        assert found
        self.assertEqual((found["learners"][1]["percent"], found["learners"][1]["passed"]), (40, False))

    def test_a_single_module_is_not_joined(self) -> None:
        self.assertIsNone(joined(self.modules[:1], Missing.OUT, ENGLISH))


if __name__ == "__main__":
    unittest.main()
