"""Work that is done again and again in the background, at once when something new comes in."""

from __future__ import annotations

import threading
import time
from collections import deque
from collections.abc import Callable, Sequence

from app.contracts import Followed
from app.support.journal import Journal

log = Journal("rounds")


class Rounds:
    """One thread that works, waits, and works again: by the clock, or only when someone asks for it.

    The work is told whether it is a full round. The first one is not when nothing goes by the clock: what is already known
    is enough then. The work may say in how many seconds it wants to go on. A round that fails is logged and the next one still comes.
    """

    def __init__(self, name: str, minutes: int, work: Callable[[bool], float | None], *, by_clock: bool = True) -> None:
        self._name = name
        self._seconds = minutes * 60
        self._work = work
        self._by_clock = by_clock
        self._wake = threading.Event()
        self._thread: threading.Thread | None = None
        self._full_at = float("-inf")
        self._busy = False

    @property
    def running(self) -> bool:
        return self._thread is not None and self._thread.is_alive()

    @property
    def busy(self) -> bool:
        """A round is going on, or about to."""
        return self._busy or self._wake.is_set()

    def start(self) -> None:
        self._thread = threading.Thread(target=self._run, name=self._name, daemon=True)
        self._thread.start()

    def wake(self) -> None:
        """A full round now. Before the start there is nothing to hurry."""
        if self.running:
            self._wake.set()

    def wake_if_due(self) -> None:
        """A full round now, if the last one is as long ago as the clock would have let it be."""
        if time.monotonic() - self._full_at >= self._seconds:
            self.wake()

    def _run(self) -> None:
        full = self._by_clock
        while True:
            self._busy = True
            self._wake.clear()
            if full:
                self._full_at = time.monotonic()
            sooner = self._round(full)
            self._busy = False
            woken = self._wake.wait(self._pause(sooner))
            full = woken or self._by_clock or full

    def _round(self, full: bool) -> float | None:
        try:
            return self._work(full)
        except Exception as error:
            log.fault("a round failed, the next one still comes", error, part=self._name)
            return None

    def _pause(self, sooner: float | None) -> float | None:
        """Seconds until the next round; None waits until someone asks."""
        if sooner is not None:
            return min(sooner, self._seconds)
        return self._seconds if self._by_clock else None


class Follower:
    """What a reader of the repos says of its rounds."""

    def __init__(self, rounds: Rounds) -> None:
        self._rounds = rounds
        self._revision = 0
        self._online = True

    @property
    def revision(self) -> int:
        return self._revision

    @property
    def running(self) -> bool:
        return self._rounds.running

    @property
    def busy(self) -> bool:
        return self._rounds.busy

    @property
    def online(self) -> bool:
        """Whether the last round reached the code host for at least one repo."""
        return self._online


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

    def __init__(self, seconds: int, works: Sequence[Followed]) -> None:
        self._seconds = seconds
        self._works = works
        self._last = float("-inf")
        self._lock = threading.Lock()

    @property
    def reading(self) -> bool:
        return any(work.busy for work in self._works)

    def now(self) -> bool:
        with self._lock:
            if time.monotonic() - self._last < self._seconds:
                return False
            self._last = time.monotonic()
        for work in self._works:
            work.again()
        return True

    def if_due(self) -> None:
        for work in self._works:
            work.again_if_due()
