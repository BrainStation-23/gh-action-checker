"""Whether what the site needs answers: asked by the outage page, by the container and by whoever watches the site."""

from __future__ import annotations

import shutil
import time
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from pathlib import Path

from app.contracts import Json
from app.enums import SitePart
from app.support.journal import Journal

log = Journal("health")


@dataclass(frozen=True, slots=True)
class Found:
    up: bool
    #: a version, a size, a driver or the kind of an error; never a name or a secret
    said: str = ""


@dataclass(frozen=True, slots=True)
class Probe:
    part: SitePart
    #: the pages cannot be shown without it
    needed: bool
    look: Callable[[], Found]
    #: for the log: what it means when it is down
    why: str = ""


class Health:
    """Looks at the parts one after the other. The log hears when one goes down and when it is back, not each time somebody asks."""

    def __init__(self, probes: Sequence[Probe]) -> None:
        self._probes = probes
        self._down: frozenset[SitePart] = frozenset()

    def __call__(self, *, needed_only: bool = False) -> Json:
        checks = [self._check(probe) for probe in self._probes if probe.needed or not needed_only]
        return {"ok": all(check["up"] for check in checks if check["needed"]), "checks": checks}

    def _check(self, probe: Probe) -> Json:
        started, broke = time.perf_counter(), None
        try:
            found = probe.look()
        except Exception as error:
            found, broke = Found(False, type(error).__name__), error
        took = round((time.perf_counter() - started) * 1000, 1)
        self._tell(probe, found, broke)
        return {"part": probe.part.value, "needed": probe.needed, "up": found.up, "ms": took, "said": found.said}

    def _tell(self, probe: Probe, found: Found, broke: Exception | None) -> None:
        part = probe.part
        if found.up == (part not in self._down):
            return
        self._down = self._down ^ {part}
        if found.up:
            log.note("a part of the site answers again", "it was looked at", part=part.value, said=found.said)
        elif broke:
            log.fault("a part of the site does not answer", broke, part=part.value)
        else:
            log.warn("a part of the site does not answer", probe.why, part=part.value, said=found.said)


def disk(folder: Path, least: int) -> Found:
    """The room left where the app writes."""
    place = next(one for one in (folder, *folder.parents) if one.exists())
    free = shutil.disk_usage(place).free
    return Found(free >= least, f"{free / 1e9:.1f} GB")
