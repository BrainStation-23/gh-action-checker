"""The dates and the fonts of the files: in words people read, in one time, and in the faces of the site."""

from __future__ import annotations

import io
import os
import re
import time
import unittest
import zipfile

from app.enums import ExportFormat, Lang, ReportName
from app.modules.reports.draw import OFFICE_FONT
from app.modules.reports.service import Reports
from app.settings import Settings
from app.support.answers import Texts, words
from app.support.say import GLUE, Say, here
from test_reports import Saved, Told


def plain(text: str) -> str:
    return text.replace(GLUE, " ")


class DatesTest(unittest.TestCase):
    def setUp(self) -> None:
        kept = os.environ.get("TZ")
        self.addCleanup(self.clock, kept)
        self.clock("Asia/Dhaka")
        self.reports = Reports(Texts(Settings.read({})), Saved(), Told())

    @staticmethod
    def clock(zone: str | None) -> None:
        if zone is None:
            os.environ.pop("TZ", None)
        else:
            os.environ["TZ"] = zone
        time.tzset()

    def file(self, form: ExportFormat, *asked: tuple[str, str], lang: Lang = Lang.EN) -> bytes:
        return self.reports.file(ReportName.COMMITS, lang, asked, form).body

    def test_a_date_reads_like_a_date(self) -> None:
        english, bangla = Say(words(Lang.EN), Lang.EN), Say(words(Lang.BN), Lang.BN)
        self.assertEqual(plain(english.moment("2026-12-09T18:05:59+06:00")), "9 Dec 2026, 18:05")
        self.assertEqual(plain(bangla.moment("2026-12-09T18:05:59+06:00")), "৯ ডিসে ২০২৬, ১৮:০৫")
        self.assertEqual([plain(english.period(name)) for name in ("2026-12-09", "2026-W09", "2026-03")], ["9 Dec 2026", "Week 9, 2026", "March 2026"])
        self.assertEqual(bangla.period("2026-W09"), "সপ্তাহ ৯, ২০২৬")

    def test_a_moment_in_utc_is_told_by_the_clock_of_the_place(self) -> None:
        self.assertEqual(here("2026-12-23T18:11:53Z"), "2026-12-24T00:11:53+06:00", "the day changes with it")
        self.assertEqual(here("2026-12-23T09:00:00+02:00"), "2026-12-23T09:00:00+02:00", "a writer's own clock stays")
        self.assertEqual(here(""), "")

    def test_no_file_for_people_shows_a_date_of_machines(self) -> None:
        for form in (ExportFormat.MD, ExportFormat.HTML):
            text = self.file(form, ("from", "2026-03-02"), ("to", "2026-03-04T23:59")).decode()
            text = plain(re.sub(r"base64,[\w+/=]+", "", text))
            self.assertIn("4 Mar 2026, 23:30", text)
            self.assertIn("2 Mar 2026 – 4 Mar 2026", text)
            self.assertIn("(GMT+6)", text)
            self.assertNotRegex(text, r"\d{4}-\d{2}-\d{2}")

    def test_a_group_by_time_is_named_in_words(self) -> None:
        text = self.file(ExportFormat.MD, ("group", "by_month")).decode()
        self.assertIn("| March 2026 |", text)
        text = self.file(ExportFormat.MD, ("group", "kind"), ("split", "by_week")).decode()
        self.assertIn("Week 10, 2026", text)

    def test_a_program_gets_dates_it_can_read(self) -> None:
        self.assertIn("2026-03-04 23:30,", self.file(ExportFormat.CSV).decode("utf-8-sig"))
        self.assertIn('"2026-03-04T23:30:00+06:00"', self.file(ExportFormat.JSON).decode())
        styles = zipfile.ZipFile(io.BytesIO(self.file(ExportFormat.XLSX))).read("xl/styles.xml").decode()
        self.assertIn("d mmm yyyy, hh:mm", styles)

    def test_a_page_holds_the_fonts_it_names(self) -> None:
        page = self.file(ExportFormat.HTML).decode()
        self.assertEqual(re.findall(r'font-family: "([\w ]+)"; font-weight', page), ["Allo", "Allo Title", "Potro Sans Bangla", "Potro Sans Bangla"])
        self.assertNotIn("http", re.sub(r"base64,[\w+/=]+", "", page), "it asks nothing of the network")
        word = zipfile.ZipFile(io.BytesIO(self.file(ExportFormat.DOCX))).read("word/styles.xml").decode()
        self.assertIn(f'w:ascii="{OFFICE_FONT}"', word)


if __name__ == "__main__":
    unittest.main()
