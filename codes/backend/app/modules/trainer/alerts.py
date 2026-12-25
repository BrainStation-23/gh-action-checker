"""Tells trainers when a check has ended, when marks have fallen and when a deadline is near. No message names a learner."""

from __future__ import annotations

import json
import threading
from collections.abc import Iterable, Iterator, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from http.client import HTTPException
from typing import Final

from app.contracts import CheckSource, Json
from app.enums import AlertKind
from app.modules.trainer.ways import Way
from app.settings import Settings
from app.support.answers import Texts
from app.support.journal import Journal
from app.support.say import Say, here
from app.support.stores import Files

log = Journal("alerts")
NAME: Final = "alerts"
MOST_TOLD: Final = 200
LEAST_FALL: Final = 0.05
"""Less than this is rounding."""


@dataclass(frozen=True, slots=True)
class Alert:
    kind: AlertKind
    about: str
    """The check or the deadline it tells of, so none is told twice."""
    title: str
    text: str

    @property
    def mark(self) -> str:
        return f"{self.kind} {self.about}"


def _check_of(module: Json) -> str:
    return f"{module['key']} {module.get('run', '')} {module.get('updated', '')}"


def _marks(module: Json) -> dict[str, float]:
    return {learner["id"]: learner["percent"] for learner in module["learners"]}


def _falls(before: Json, now: dict[str, float]) -> list[float]:
    found = (was - now[learner] for learner, was in before.items() if learner in now)
    return sorted((fall for fall in found if fall >= LEAST_FALL), reverse=True)


class Alerts:
    """Looks by the clock at what is new. What it has seen is kept, so a restart tells nothing twice."""

    def __init__(self, settings: Settings, texts: Texts, source: CheckSource, ways: Sequence[Way]) -> None:
        self._settings = settings
        self._say = Say(texts(settings.alert_lang), settings.alert_lang)
        self._source = source
        self._ways = ways
        self._files = Files(settings.trainer_dir.parent)
        self._group = settings.trainer_dir.name
        self._lock = threading.Lock()
        self._last: Json | None = None

    @property
    def on(self) -> bool:
        return bool(self._ways)

    def state(self) -> Json:
        with self._lock:
            return {
                "ways": [way.name.value for way in self._ways],
                "about": [kind.value for kind in self._settings.alert_about],
                "minutes": self._settings.alert_minutes,
                "hours": self._settings.alert_hours,
                "last": self._last,
            }

    def look(self, _: bool = True) -> None:
        """One round: what is new is told, and only then remembered."""
        modules = self._source.current(self._settings.alert_lang)[1]
        kept = self._kept()
        seen, told = kept["seen"], kept["told"]
        for module in modules:
            key = module["key"]
            if self._tell(self._of_check(module, seen[key]) if key in seen else (), told):
                seen[key] = {"check": _check_of(module), "marks": _marks(module)}
        titles = {module["key"]: module["title"] for module in modules}
        near = {key: until for key, until in self._source.deadlines().items() if key in titles and self._is_near(until)}
        self._tell((self._of_deadline(titles[key], key, until) for key, until in near.items()), told)
        self._files.write(self._group, NAME, json.dumps({"seen": seen, "told": told[-MOST_TOLD:]}), 0)

    def _tell(self, alerts: Iterable[Alert], told: list[str]) -> bool:
        """False when one of them reached nobody: that one is told again at the next round."""
        wanted = [alert for alert in alerts if alert.kind in self._settings.alert_about and alert.mark not in told]
        sent = [alert.mark for alert in wanted if self.send(alert)]
        told += sent
        return len(sent) == len(wanted)

    def _kept(self) -> Json:
        """A file that broke is begun anew: at worst one check is not told of."""
        try:
            kept = json.loads(self._files.read(self._group, NAME) or "{}")
            return {"seen": dict(kept.get("seen", {})), "told": list(kept.get("told", []))}
        except (ValueError, TypeError, AttributeError) as error:
            log.warn("what the alerts had seen was not read", error, hint="they begin anew")
            return {"seen": {}, "told": []}

    def _link(self, module: str) -> str:
        host = next(iter(self._settings.allowed_hosts), "")
        return f"\nhttps://{host}/results?module={module}" if host else ""

    def _of_check(self, module: Json, seen: Json) -> Iterator[Alert]:
        """A module that was checked again since, and whose marks fell."""
        check = _check_of(module)
        if check == seen["check"]:
            return
        say, now, title = self._say, _marks(module), module["title"]
        falls = _falls(seen["marks"], now)
        if now:
            mean = say.number(round(sum(now.values()) / len(now), 1))
            yield Alert(AlertKind.RUN, check, say("alert.run", module=title), say("alert.run.text", n=len(now), mean=mean) + self._link(module["key"]))
        if falls:
            most = say.number(round(falls[0], 1))
            yield Alert(AlertKind.FALL, check, say("alert.fall", module=title), say("alert.fall.text", n=len(falls), most=most) + self._link(module["key"]))

    def _is_near(self, until: str) -> bool:
        left = datetime.fromisoformat(until) - datetime.now(UTC)
        return timedelta() < left <= timedelta(hours=self._settings.alert_hours)

    def _of_deadline(self, title: str, key: str, until: str) -> Alert:
        say = self._say
        return Alert(
            AlertKind.DEADLINE,
            f"{key} {until}",
            say("alert.deadline", module=title),
            say("alert.deadline.text", when=say.moment(here(until))) + self._link(key),
        )

    def send(self, alert: Alert) -> bool:
        """True once one way took it. The others are named in the log, so nobody gets it twice."""
        reached = [way for way in self._ways if self._sent(way, alert)]
        with self._lock:
            self._last = {"at": datetime.now(UTC).isoformat(timespec="seconds"), "kind": alert.kind.value, "ok": len(reached) == len(self._ways)}
        return bool(reached)

    def _sent(self, way: Way, alert: Alert) -> bool:
        try:
            way.send(alert.title, alert.text)
        except (OSError, ValueError, HTTPException) as error:
            log.warn("an alert was not sent", type(error).__name__, way=way.name.value, about=alert.kind.value)
            return False
        log.note("an alert was sent", "something is new", way=way.name.value, about=alert.kind.value)
        return True
