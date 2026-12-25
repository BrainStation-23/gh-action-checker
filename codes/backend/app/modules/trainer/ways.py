"""The ways an alert goes out: to a chat's webhook, and by mail. Neither says in the log where to."""

from __future__ import annotations

import json
import smtplib
import ssl
import urllib.request
from collections.abc import Sequence
from email.message import EmailMessage
from typing import Final, Protocol
from urllib.parse import SplitResult, unquote, urlsplit

from app.enums import AlertWay
from app.settings import Settings
from app.support.journal import Journal

log = Journal("alerts")
SECONDS: Final = 10
AT_HOME: Final = ("127.0.0.1", "localhost", "::1")
MAIL_PORTS: Final = {"smtp": 587, "smtps": 465}


class Way(Protocol):
    name: AlertWay

    def send(self, title: str, text: str) -> None:
        """Raises OSError or ValueError when it did not arrive."""
        ...


class _Straight(urllib.request.HTTPRedirectHandler):
    """The address is a secret of its own: it is not carried on to wherever an answer points."""

    def redirect_request(self, *_: object, **__: object) -> None:
        return None


class Chat:
    """A webhook that takes {"text": ...}: Slack, Mattermost, Google Chat, Teams."""

    name = AlertWay.CHAT

    def __init__(self, url: str) -> None:
        self._url = url
        self._opener = urllib.request.build_opener(_Straight)

    def send(self, title: str, text: str) -> None:
        body = json.dumps({"text": f"{title}\n{text}"}, ensure_ascii=False).encode()
        asked = urllib.request.Request(self._url, body, {"Content-Type": "application/json", "User-Agent": "repo-checker"})
        with self._opener.open(asked, timeout=SECONDS):
            return


class Mail:
    name = AlertWay.MAIL

    def __init__(self, server: SplitResult, to: Sequence[str]) -> None:
        self._server = server
        self._to = to

    def send(self, title: str, text: str) -> None:
        user = unquote(self._server.username or "")
        letter = EmailMessage()
        letter["Subject"], letter["To"] = title, ", ".join(self._to)
        letter["From"] = user if "@" in user else self._to[0]
        letter.set_content(text)
        with self._open() as server:
            if user:
                server.login(user, unquote(self._server.password or ""))
            server.send_message(letter)

    def _open(self) -> smtplib.SMTP:
        host, port = self._server.hostname or "", self._server.port or MAIL_PORTS[self._server.scheme]
        if self._server.scheme == "smtps":
            return smtplib.SMTP_SSL(host, port, timeout=SECONDS, context=ssl.create_default_context())
        server = smtplib.SMTP(host, port, timeout=SECONDS)
        if host not in AT_HOME:
            server.starttls(context=ssl.create_default_context())
        return server


def _chat(url: str) -> Chat | None:
    parts = urlsplit(url)
    if parts.hostname and (parts.scheme == "https" or (parts.scheme == "http" and parts.hostname in AT_HOME)):
        return Chat(url)
    log.warn("alerts do not go to a chat", "ALERT_URL is no https address")
    return None


def _mail(url: str, to: Sequence[str]) -> Mail | None:
    server = urlsplit(url)
    if server.hostname and server.scheme in MAIL_PORTS and to:
        return Mail(server, to)
    log.warn("alerts do not go by mail", "ALERT_MAIL needs SMTP_URL, and SMTP_URL needs ALERT_MAIL")
    return None


def ways_of(settings: Settings) -> list[Way]:
    chat = _chat(settings.alert_url) if settings.alert_url else None
    mail = _mail(settings.smtp_url, settings.alert_mail) if settings.smtp_url or settings.alert_mail else None
    return [way for way in (chat, mail) if way]
