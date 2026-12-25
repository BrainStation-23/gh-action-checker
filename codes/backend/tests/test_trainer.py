"""The trainer's part: who gets in, the notes, and the alerts. Nothing here leaves this machine."""

from __future__ import annotations

import json
import smtplib
import stat
import tempfile
import threading
import unittest
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import Any, ClassVar
from unittest import mock

from api_examples import PAGE, send
from app.contracts import BadQuestion, Json, NoAnswer
from app.enums import AlertKind, AlertWay, Lang, TrainerDoor
from app.modules.trainer.alerts import Alert, Alerts
from app.modules.trainer.notes import MOST, Notes
from app.modules.trainer.ways import Chat, Mail, ways_of
from app.settings import TRAINER_HEADER, Settings, misread
from app.support.answers import Texts
from app.support.endpoints import settings_list
from little_site import KEY, little_site

LONG = "0123456789abcdef"


class DoorTest(unittest.TestCase):
    def test_only_this_machine_is_open_without_a_key(self) -> None:
        cases = (
            ({}, TrainerDoor.OPEN),
            ({"ALLOWED_HOSTS": "checker.example.com"}, TrainerDoor.OFF),
            ({"TRAINER_KEY": LONG}, TrainerDoor.KEY),
            ({"TRAINER_KEY": LONG, "ALLOWED_HOSTS": "checker.example.com"}, TrainerDoor.KEY),
            ({"TRAINER_KEY": "short"}, TrainerDoor.OFF),
        )
        for env, door in cases:
            self.assertEqual(Settings.read(env).trainer_door, door, env)
        self.assertEqual((misread({"TRAINER_KEY": "short"}), misread({"TRAINER_KEY": LONG})), (["TRAINER_KEY"], []))

    def test_the_door(self) -> None:
        with little_site() as site:
            def status(state: str, headers: dict[str, str], path: str = "/api/trainer/notes") -> int:
                return send(site.app(state), "GET", path, headers).status

            for path in ("/api/trainer/notes", "/api/trainer/alike", "/api/trainer/alerts", "/api/trainer/alike/learner-1/learner-2"):
                self.assertEqual(status("", {}, path), 200, path)
                self.assertEqual(status("served", {}, path), 404, path)
                self.assertEqual(status("key", {}, path), 401, path)
            self.assertEqual(status("", {"X-Forwarded-For": "203.0.113.9"}), 404)
            self.assertEqual(status("key", {TRAINER_HEADER: KEY, "X-Forwarded-For": "203.0.113.9"}), 200)
            self.assertEqual(status("key", {TRAINER_HEADER: "কী"}), 401)

    def test_guessing_is_slowed_down_and_the_right_key_still_opens(self) -> None:
        with little_site() as site:
            app = site.app("key")
            tries = [send(app, "GET", "/api/trainer/alerts", {TRAINER_HEADER: f"guess-{number}"}).status for number in range(25)]
            self.assertEqual((tries[0], tries[-1]), (401, 429))
            self.assertEqual(send(app, "GET", "/api/trainer/alerts", {TRAINER_HEADER: KEY}).status, 200)

    def test_a_note_is_written_from_this_page_only(self) -> None:
        with little_site() as site:
            app, body = site.app(""), json.dumps({"learner": "learner-2", "text": "  Call on Sunday.  "}).encode()
            typed = {"Content-Type": "application/json"}
            self.assertEqual(send(app, "POST", "/api/trainer/notes", typed, body).status, 403)
            self.assertEqual(send(app, "POST", "/api/trainer/notes", {**typed, **PAGE, "Origin": "https://else.example"}, body).status, 403)
            made = send(app, "POST", "/api/trainer/notes", {**typed, **PAGE}, body)
            self.assertEqual((made.status, json.loads(made.body)["text"]), (200, "Call on Sunday."))
            found = json.loads(send(app, "GET", "/api/trainer/notes", {}).body)["notes"]
            self.assertEqual([note["learner"] for note in found], ["learner-2", "learner-1"])
            library = json.dumps(site.app("").openapi()) + send(app, "GET", "/api/search", {}).body.decode() + send(app, "GET", "/api/results", {}).body.decode()
            self.assertNotIn("Call on Sunday.", library)

    def test_the_page_of_the_api_tells_no_secret(self) -> None:
        env = {"TRAINER_KEY": LONG, "ALERT_URL": "https://chat.example/s3cret", "ALERT_MAIL": "someone@example.com", "SMTP_URL": "smtps://a:b@mail.example"}
        words = {f"env.{name}": "" for name in Texts(Settings.read({}))(Lang.EN) for name in [name.removeprefix("env.")]}
        said = json.dumps(settings_list(Settings.read(env), words), default=str)
        for secret in (LONG, "s3cret", "someone", "mail.example"):
            self.assertNotIn(secret, said)


class NotesTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.folder = Path(box.name) / "trainer"
        self.notes = Notes(self.folder, lambda: frozenset({"one", "two"}))

    def test_they_stay_and_the_newest_is_first(self) -> None:
        self.assertEqual(self.notes.every(), [])
        first, second = self.notes.add("one", "ভালো কাজ"), self.notes.add("two", "b")
        assert first and second
        again = Notes(self.folder, lambda: frozenset())
        self.assertEqual([note["text"] for note in again.every()], ["b", "ভালো কাজ"])
        self.assertTrue(again.remove(first["id"]))
        self.assertFalse(again.remove(first["id"]))
        self.assertEqual(self.notes.every(), [second])
        self.assertEqual(stat.S_IMODE((self.folder / "notes.json").stat().st_mode), 0o600)

    def test_a_stranger_gets_none_and_there_is_an_end(self) -> None:
        self.assertIsNone(self.notes.add("nobody", "a"))
        for number in range(MOST):
            self.notes.add("one", str(number))
        with self.assertRaises(BadQuestion):
            self.notes.add("one", "one more")
        self.assertIsNotNone(self.notes.add("two", "fine"))

    def test_a_broken_file_is_not_written_over(self) -> None:
        self.folder.mkdir()
        path = self.folder / "notes.json"
        path.write_text('{"notes": [{"id": "a"', encoding="utf-8")
        for ask in (self.notes.every, lambda: self.notes.add("one", "a"), lambda: self.notes.remove("a")):
            with self.assertRaises(NoAnswer):
                ask()
        self.assertEqual(path.read_text(encoding="utf-8"), '{"notes": [{"id": "a"')

    def test_many_at_once_lose_nothing(self) -> None:
        writers = [threading.Thread(target=self.notes.add, args=("one", str(number))) for number in range(20)]
        for writer in writers:
            writer.start()
        for writer in writers:
            writer.join()
        self.assertEqual(len(self.notes.every()), 20)


class Site:
    """Results and deadlines that a test changes."""

    def __init__(self) -> None:
        self.marks = {"learner-1": 80.0, "learner-2": 60.0}
        self.run = "run-1"
        self.until: dict[str, str] = {}

    def current(self, lang: Lang) -> tuple[str, list[Json]]:
        learners = [{"id": key, "name": "Learner", "percent": percent} for key, percent in self.marks.items()]
        return "", [{"key": "shop", "title": "Shop", "run": self.run, "updated": "", "learners": learners}]

    def deadlines(self) -> dict[str, str]:
        return self.until

    def learners(self) -> frozenset[str]:
        return frozenset(self.marks)


class Ear:
    """A way that remembers what it was told, or refuses."""

    name = AlertWay.CHAT

    def __init__(self) -> None:
        self.heard: list[tuple[str, str]] = []
        self.deaf = False

    def send(self, title: str, text: str) -> None:
        if self.deaf:
            raise OSError("no line")
        self.heard.append((title, text))


class AlertsTest(unittest.TestCase):
    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.settings = replace(Settings.read({}), trainer_dir=Path(box.name) / "trainer")
        self.site, self.ear = Site(), Ear()

    def alerts(self, **changed: Any) -> Alerts:
        settings = replace(self.settings, **changed)
        return Alerts(settings, Texts(settings), self.site, [self.ear])

    def test_the_first_look_tells_nothing_and_a_restart_tells_nothing_twice(self) -> None:
        self.alerts().look()
        self.assertEqual(self.ear.heard, [])
        self.site.run, self.site.marks["learner-2"] = "run-2", 52.0
        self.alerts().look()
        self.alerts().look()
        self.assertEqual(
            self.ear.heard,
            [
                ("Shop: the check has ended", "2 people were checked. The average is 66 of 100."),
                ("Shop: marks have fallen", "For 1 person, by 8 marks."),
            ],
        )

    def test_nobody_is_named(self) -> None:
        self.alerts().look()
        self.site.run, self.site.marks = "run-2", {"learner-1": 1.0, "learner-2": 2.0}
        self.alerts(allowed_hosts=("checker.example.com",)).look()
        said = json.dumps(self.ear.heard)
        self.assertNotIn("learner", said)
        self.assertIn("https://checker.example.com/results?module=shop", said)

    def test_what_did_not_arrive_is_told_again_and_only_that(self) -> None:
        alerts = self.alerts()
        alerts.look()
        self.site.run, self.ear.deaf = "run-2", True
        with self.assertNoLogs("alerts", level="CRITICAL"):
            alerts.look()
        self.assertFalse(alerts.state()["last"]["ok"])
        self.ear.deaf = False
        alerts.look()
        alerts.look()
        self.assertEqual([title for title, _ in self.ear.heard], ["Shop: the check has ended"])
        self.assertTrue(alerts.state()["last"]["ok"])

    def test_a_deadline_is_told_once_when_it_is_near(self) -> None:
        now = datetime.now(UTC)
        for hours, count in ((30, 0), (-1, 0), (5, 1), (5, 1)):
            self.site.until = {"shop": (now + timedelta(hours=hours)).isoformat(), "gone": (now + timedelta(hours=1)).isoformat()}
            self.alerts().look()
            self.assertEqual(len(self.ear.heard), count, hours)

    def test_only_what_was_asked_for(self) -> None:
        only = self.alerts(alert_about=(AlertKind.FALL,), alert_lang=Lang.BN)
        only.look()
        self.site.run = "run-2"
        only.look()
        self.assertEqual(self.ear.heard, [])
        self.site.run, self.site.marks["learner-1"] = "run-3", 70.0
        only.look()
        self.assertEqual(self.ear.heard, [("Shop: নম্বর কমেছে", "১ জনের কমেছে। সবচেয়ে বেশি কমেছে ১০ নম্বর।")])

    def test_a_broken_memory_begins_anew(self) -> None:
        path = self.settings.trainer_dir / "alerts.json"
        for text in ("[]", "{", '{"seen": 3}'):
            path.parent.mkdir(exist_ok=True)
            path.write_text(text, encoding="utf-8")
            self.alerts().look()
        self.assertEqual(self.ear.heard, [])
        self.assertIn("shop", json.loads(path.read_text(encoding="utf-8"))["seen"])


class Hook(BaseHTTPRequestHandler):
    """A chat's webhook on this machine."""

    got: ClassVar[list[Json]] = []

    def do_POST(self) -> None:
        if self.path == "/moved":
            self.send_response(302)
            self.send_header("Location", "/hook")
            self.end_headers()
            return
        self.got.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        self.send_response(200)
        self.end_headers()

    def log_message(self, *_: object) -> None:
        """Quiet."""


class WaysTest(unittest.TestCase):
    def test_a_chat_is_told_and_a_redirect_is_not_followed(self) -> None:
        server = HTTPServer(("127.0.0.1", 0), Hook)
        self.addCleanup(server.server_close)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        Hook.got.clear()
        at = f"http://127.0.0.1:{server.server_port}"
        Chat(f"{at}/hook").send("Shop: শেষ", "text")
        self.assertEqual(Hook.got, [{"text": "Shop: শেষ\ntext"}])
        with self.assertRaises(OSError):
            Chat(f"{at}/moved").send("a", "b")
        self.assertEqual(len(Hook.got), 1)

    def test_mail_is_only_sent_over_a_safe_line(self) -> None:
        [mail] = ways_of(Settings.read({"SMTP_URL": "smtp://post%40example.com:p%2Fw@mail.example", "ALERT_MAIL": "a@example.com, b@example.com"}))
        self.assertIsInstance(mail, Mail)
        with mock.patch.object(smtplib, "SMTP") as opened:
            mail.send("Shop: শেষ", "text")
        server = opened.return_value
        self.assertEqual(opened.call_args.args, ("mail.example", 587))
        server.starttls.assert_called_once()
        said = server.__enter__.return_value
        said.login.assert_called_once_with("post@example.com", "p/w")
        letter = said.send_message.call_args.args[0]
        self.assertEqual((letter["To"], letter["From"], letter["Subject"]), ("a@example.com, b@example.com", "post@example.com", "Shop: শেষ"))

    def test_an_address_that_cannot_be_meant_is_left_out(self) -> None:
        for env in ({}, {"ALERT_URL": "http://chat.example/x"}, {"ALERT_URL": "file:///etc/passwd"}, {"ALERT_MAIL": "a@example.com"}, {"SMTP_URL": "ftp://a"}):
            self.assertEqual(ways_of(Settings.read(env)), [], env)

    def test_an_alert_that_fails_in_one_way_still_goes_the_other(self) -> None:
        with tempfile.TemporaryDirectory() as box:
            settings = replace(Settings.read({}), trainer_dir=Path(box) / "trainer")
            deaf, ear = Ear(), Ear()
            deaf.deaf = True
            alerts = Alerts(settings, Texts(settings), Site(), [deaf, ear])
            self.assertTrue(alerts.send(Alert(AlertKind.RUN, "x", "a", "b")))
            self.assertEqual((ear.heard, alerts.state()["last"]["ok"]), ([("a", "b")], False))


if __name__ == "__main__":
    unittest.main()
