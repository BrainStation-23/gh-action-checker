"""What trainers write about learners: one file in the site's own folder, in no report, no search and no log."""

from __future__ import annotations

import json
import secrets
import threading
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path
from typing import Final

from app.contracts import BadQuestion, Json, NoAnswer
from app.support.journal import Journal

log = Journal("notes")
MOST: Final = 50
"""Notes about one learner."""
FILE: Final = "notes.json"
OWN: Final = 0o600


class Notes:
    def __init__(self, folder: Path, known: Callable[[], frozenset[str]]) -> None:
        self._path = folder / FILE
        self._known = known
        self._lock = threading.Lock()

    def every(self) -> list[Json]:
        with self._lock:
            return self._read()

    def add(self, learner: str, text: str) -> Json | None:
        if learner not in self._known():
            return None
        note = {"id": secrets.token_hex(8), "learner": learner, "text": text, "at": datetime.now(UTC).isoformat(timespec="seconds")}
        with self._lock:
            notes = self._read()
            if sum(one["learner"] == learner for one in notes) >= MOST:
                raise BadQuestion("too many notes")
            self._write([note, *notes])
        return note

    def remove(self, note: str) -> bool:
        with self._lock:
            notes = self._read()
            left = [one for one in notes if one["id"] != note]
            if len(left) == len(notes):
                return False
            self._write(left)
        return True

    def _read(self) -> list[Json]:
        """A file that cannot be read is never written over: what is in it may still be saved."""
        try:
            found = json.loads(self._path.read_text(encoding="utf-8"))["notes"]
        except FileNotFoundError:
            return []
        except (OSError, ValueError, KeyError, TypeError) as error:
            log.fault("the notes were not read", error, hint="nothing is written until their file is mended")
            raise NoAnswer("notes") from error
        return list(found)

    def _write(self, notes: list[Json]) -> None:
        """Beside the old file first, then in its place: nobody meets one half written."""
        fresh = self._path.with_suffix(".new")
        try:
            self._path.parent.mkdir(parents=True, exist_ok=True)
            fresh.touch(mode=OWN)
            fresh.write_text(json.dumps({"notes": notes}, ensure_ascii=False, indent=1), encoding="utf-8")
            fresh.replace(self._path)
        except OSError as error:
            log.fault("a note was not kept", error)
            raise NoAnswer("notes") from error
