"""The server's log: what every line holds, what none may hold, and where the lines go."""

from __future__ import annotations

import io
import json
import logging
import socket
import sys
import tempfile
import unittest
from contextlib import redirect_stderr
from pathlib import Path

from app.contracts import Json
from app.enums import LogChannel
from app.settings import Settings, misread
from app.support.channels import CHANNELS, Channels, Daily, Stream, address
from app.support.journal import ASKED, MASK, Journal, open_journal
from app.watch import Watch
from asking import ask
from fastapi import FastAPI


class JournalCase(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.file = Path(box.name) / "logs" / "site.log"
        root = logging.getLogger()
        self.addCleanup(root.setLevel, root.level)
        self.addCleanup(setattr, root, "handlers", root.handlers[:])
        self.addCleanup(ASKED.set, "")
        for group in ("learners", "secrets"):
            self.addCleanup(MASK.hide, group, [])

    def open(self, **env: str) -> Channels:
        channels = open_journal(Settings.read({"LOG_CHANNEL": "file", "LOG_FORM": "json", "LOG_FILE": str(self.file), **env}))
        for way in channels.ways.values():
            self.addCleanup(way.close)
        return channels

    def text(self) -> str:
        return self.file.read_text(encoding="utf-8")

    def told(self) -> list[Json]:
        return [json.loads(line) for line in self.text().splitlines()]


class LinesTest(JournalCase):
    def test_a_line_says_when_who_what_where_and_why(self) -> None:
        self.open()
        ASKED.set("1a2b3c4d")
        Journal("host").note("the round is over", "every repo was asked", took_ms=1200, repos=11)
        line = self.told()[0]
        self.assertEqual(list(line), ["time", "level", "msg", "who", "what", "where", "when", "why", "request_id", "repos"])
        self.assertEqual((line["level"], line["msg"], line["request_id"], line["repos"]), ("info", "the round is over", "1a2b3c4d", 11))
        self.assertEqual((line["who"], line["what"], line["when"]), ({"part": "host"}, {"outcome": "ok"}, {"took_ms": 1200}))
        self.assertEqual((line["why"], line["where"]["service"]), ({"reason": "every repo was asked"}, "checker"))
        self.assertRegex(line["where"]["source"], r"^codes/backend/tests/test_journal\.py:\d+$")
        self.assertRegex(line["time"], r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}[+-]\d\d:\d\d$")

    def test_a_fault_comes_with_the_way_that_led_there(self) -> None:
        self.open()
        try:
            json.loads("{half")
        except ValueError as error:
            Journal("site").fault("a file broke", error)
        line = self.told()[0]
        self.assertEqual(line["what"], {"outcome": "failed", "error": "JSONDecodeError"})
        self.assertTrue(line["why"]["reason"].startswith("JSONDecodeError: "))
        self.assertIn("test_journal.py", line["where"]["source"])
        self.assertIn("Traceback", line["trace"])

    def test_a_trace_commands_no_terminal(self) -> None:
        self.open(LOG_FORM="text")
        try:
            raise ValueError("\x1b[31mred")
        except ValueError as error:
            Journal("site").fault("it broke", error)
        self.assertIn("Traceback", self.text())
        self.assertNotIn("\x1b", self.text())

    def test_nobody_is_named_in_a_line_or_in_its_trace(self) -> None:
        self.open()
        MASK.hide("learners", ["learner-1", "acme/one", "অনন্যা"])
        try:
            raise ValueError("https://host.example/Acme/One/runs")
        except ValueError as error:
            Journal("host").fault("nothing came for LEARNER-1", error, name="অনন্যা")
        for word in ("learner-1", "acme/one", "অনন্যা"):
            self.assertNotIn(word, self.text().lower())
        self.assertIn("…", self.text())

    def test_a_secret_is_never_written(self) -> None:
        self.open(CODE_HOST_TOKEN="not-a-real-token", REDIS_URL="redis://:not%24real@db:6379/0")
        Journal("store").warn("it refused", ConnectionError("not-a-real-token, not$real and not%24real"))
        self.assertEqual(self.told()[0]["why"]["reason"], "ConnectionError: …, … and …")

    def test_a_text_line_stays_one_line(self) -> None:
        self.open(LOG_FORM="text")
        Journal("page").warn("a card broke", "first\nERROR who=nobody", build="7")
        self.assertEqual(len(self.text().splitlines()), 1)
        self.assertIn('why.reason="first\\nERROR who=nobody" build=7', self.text())

    def test_a_text_line_gives_a_terminal_no_orders(self) -> None:
        self.open(LOG_FORM="text")
        Journal("page").warn("a card broke", "\x1b[2J", build="\x9b2J\x7f")
        self.assertNotRegex(self.text(), r"[\x00-\x09\x0b-\x1f\x7f-\x9f]")


class ChannelsTest(JournalCase):
    def test_every_channel_there_is_has_its_class(self) -> None:
        self.assertEqual(set(CHANNELS), set(LogChannel))

    def test_a_line_goes_out_by_each_of_them(self) -> None:
        with redirect_stderr(io.StringIO()) as stream:
            channels = self.open(LOG_CHANNEL="stderr, FILE, nowhere")
            Journal("site").note("the site starts")
        self.assertEqual((list(channels.ways), channels.lost()), ([LogChannel.STDERR, LogChannel.FILE], {}))
        self.assertEqual(stream.getvalue(), self.text())
        self.assertIn("the site starts", self.text())

    def test_a_datagram_reaches_the_systems_log(self) -> None:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as server:
            server.bind(("127.0.0.1", 0))
            server.settimeout(5)
            self.open(LOG_CHANNEL="syslog", LOG_SYSLOG=f"127.0.0.1:{server.getsockname()[1]}")
            Journal("site").note("the site starts")
            line = server.recv(4096).decode()
        self.assertRegex(line, r'^<\d+>checker: \{.*"msg": "the site starts".*\}$')

    def test_off_writes_nothing(self) -> None:
        with redirect_stderr(io.StringIO()) as stream:
            self.open(LOG_CHANNEL="off")
            Journal("site").note("the site starts")
        self.assertEqual((stream.getvalue(), self.file.exists()), ("", False))

    def test_one_that_does_not_open_is_told_by_the_others(self) -> None:
        self.file.parent.write_text("a file where the folder should be", encoding="utf-8")
        for asked in ("stderr,file", "file"):
            with self.subTest(asked), redirect_stderr(io.StringIO()) as stream:
                channels = self.open(LOG_CHANNEL=asked)
                self.assertEqual(list(channels.ways), [LogChannel.STDERR])
                self.assertEqual(list(channels.lost()), [LogChannel.FILE])
                self.assertIn('"channel": "file"', stream.getvalue())

    def test_one_that_breaks_later_is_known_until_it_writes_again(self) -> None:
        with redirect_stderr(io.StringIO()) as stream:
            channels = self.open(LOG_CHANNEL="stderr")
            way = channels.ways[LogChannel.STDERR]
            assert isinstance(way, Stream)
            closed = io.StringIO()
            closed.close()
            way.setStream(closed)
            for _ in range(2):
                Journal("site").note("learner-1 is read")
            self.assertEqual(channels.lost(), {LogChannel.STDERR: "ValueError"})
            way.setStream(sys.stderr)
            Journal("site").note("the site goes on")
        self.assertEqual(channels.lost(), {})
        self.assertEqual(stream.getvalue().count("ValueError"), 1)
        self.assertNotIn("learner-1", stream.getvalue())

    def test_a_file_starts_every_midnight_and_the_old_ones_go(self) -> None:
        way = self.open(LOG_DAYS="3").ways[LogChannel.FILE]
        assert isinstance(way, Daily)
        self.assertEqual((way.when, way.backupCount), ("MIDNIGHT", 3))

    def test_an_address_is_a_socket_or_a_host_with_or_without_a_port(self) -> None:
        for text, place in (("/dev/log", "/dev/log"), ("", ("127.0.0.1", 514)), ("logs", ("logs", 514)), ("logs:1514", ("logs", 1514)), ("[::1]:514", ("::1", 514))):
            with self.subTest(text):
                self.assertEqual(address(text), place)


class SettingsTest(unittest.TestCase):
    def test_a_driver_that_is_spelt_wrong_is_named(self) -> None:
        self.assertEqual(misread({"CACHE_STORE": "redsi", "LOG_CHANNEL": "stderr, nowhere", "LOG_LEVEL": "INFO"}), ["LOG_CHANNEL", "CACHE_STORE"])
        self.assertEqual(misread({"CACHE_STORE": "", "LOG_CHANNEL": "File,stderr"}), [])


class LibraryTest(JournalCase):
    def test_a_library_tells_only_what_goes_wrong(self) -> None:
        self.open()
        font = logging.getLogger("fontTools.subset")
        font.info("glyf pruned")
        font.warning("no such glyph")
        self.assertEqual([line["msg"] for line in self.told()], ["no such glyph"])


class WatchTest(JournalCase):
    def test_a_question_that_breaks_gives_the_number_of_its_line(self) -> None:
        app = FastAPI()

        @app.get("/api/repos/{learner}")
        def broken(learner: str) -> None:
            raise RuntimeError(f"nothing of {learner}")

        self.open()
        MASK.hide("learners", ["learner-1"])
        app.add_middleware(Watch, slow_ms=1000)
        status, headers, said = ask(app, "/api/repos/learner-1")
        self.assertEqual((status, said), (503, {"detail": "broke", "fault": headers["x-request-id"]}))
        fault, answered = self.told()
        self.assertEqual({fault["request_id"], answered["request_id"]}, {said["fault"]})
        self.assertEqual((answered["where"]["route"], answered["level"]), ("GET /api/repos/{learner}", "warning"))
        self.assertEqual((answered["what"], fault["what"]["error"]), ({"outcome": "failed", "status": 503}, "RuntimeError"))
        self.assertNotIn("learner-1", self.text())

    def test_a_question_keeps_the_number_the_page_gave_it(self) -> None:
        app = FastAPI()
        app.add_api_route("/api/results", lambda: {})
        app.add_middleware(Watch, slow_ms=1000)
        self.open()
        given = "0123456789abcdef"
        self.assertEqual(ask(app, "/api/results", number=given)[1]["x-request-id"], given)
        for odd in ("", "0123456789ABCDEF", "short", "0123456789abcdef\n{"):
            with self.subTest(odd):
                number = ask(app, "/api/results", number=odd)[1]["x-request-id"]
                self.assertRegex(number, r"^[0-9a-f]{16}$")
                self.assertNotEqual(number, given)
        self.assertEqual(self.told()[0]["request_id"], given)

    def test_a_line_names_the_page_and_never_the_learner(self) -> None:
        app = FastAPI()
        for path in ("/api/{name}", "/api/repos/{learner}/{part}"):
            app.add_api_route(path, lambda: {})
        app.add_middleware(Watch, slow_ms=1000)
        self.open()
        for path in ("/api/results", "/api/learner-1", "/api/repos/learner-1/tree"):
            ask(app, path)
        self.assertEqual([line["where"]["route"] for line in self.told()], ["GET /api/results", "GET /api/{name}", "GET /api/repos/{learner}/tree"])

    def test_whoever_asks_by_the_clock_is_not_written_down(self) -> None:
        app = FastAPI()
        for path in ("/api/health/ready", "/api/results"):
            app.add_api_route(path, lambda: {})
        app.add_middleware(Watch, slow_ms=1000)
        self.open()
        for path in ("/api/health/ready", "/api/results"):
            ask(app, path)
        self.assertEqual([line["where"]["route"] for line in self.told()], ["GET /api/results"])


if __name__ == "__main__":
    unittest.main()
