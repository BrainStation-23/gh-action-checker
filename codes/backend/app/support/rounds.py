"""Work that is done again and again in the background, at once when something new comes in."""

from __future__ import annotations

import threading
import time
from collections import deque
from collections.abc import Callable, Sequence

from app.support.journal import Journal

log = Journal("rounds")


class Rounds:
    """One thread that works, waits, and works again. The work may say in how many seconds it wants to go on. A round that fails is logged and the next one still comes."""

    def __init__(self, name: str, minutes: int, work: Callable[[], float | None]) -> None:
        self._name = name
        self._seconds = minutes * 60
        self._work = work
        self._wake = threading.Event()
        self._thread: threading.Thread | None = None

    @property
    def running(self) -> bool:
        return self._thread is not None and self._thread.is_alive()

    def start(self) -> None:
        self._thread = threading.Thread(target=self._run, name=self._name, daemon=True)
        self._thread.start()

    def wake(self) -> None:
        self._wake.set()

    def _run(self) -> None:
        while True:
            self._wake.clear()
            sooner: float | None = None
            try:
                sooner = self._work()
            except Exception as error:
                log.fault("a round failed, the next one still comes", error, who=self._name)
            self._wake.wait(self._seconds if sooner is None else min(sooner, self._seconds))


class Few:
    """Lets something happen, but not more than `most` times in `seconds`."""

    def __init__(self, most: int, seconds: float) -> None:
        self._seconds = seconds
        self._times: deque[float] = deque(maxlen=most)
        self._lock = threading.Lock()

    def __call__(self) -> bool:
        with self._lock:
            now = time.monotonic()
            if len(self._times) == self._times.maxlen and now - self._times[0] < self._seconds:
                return False
            self._times.append(now)
            return True


class Again:
    """Lets anyone ask for a round now, but not more often than every `seconds`."""

    def __init__(self, seconds: int, works: Sequence[Callable[[], None]]) -> None:
        self._seconds = seconds
        self._works = works
        self._last = float("-inf")
        self._lock = threading.Lock()

    def __call__(self) -> bool:
        with self._lock:
            if time.monotonic() - self._last < self._seconds:
                return False
            self._last = time.monotonic()
        for work in self._works:
            work()
        return True
