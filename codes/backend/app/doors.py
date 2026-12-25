"""Who may ask for what: a POST only from this site's own page, and the trainer's part only for a trainer."""

from __future__ import annotations

import hmac
from collections.abc import Callable
from typing import Final

from fastapi import HTTPException, Request
from serve import HEADER

from app.enums import TrainerDoor
from app.settings import TRAINER_HEADER, Settings
from app.support.rounds import Few

LOOPBACK: Final = ("127.0.0.1", "localhost", "[::1]")
PASSED_ON: Final = ("forwarded", "x-forwarded-for", "x-forwarded-host", "x-real-ip")
"""What a proxy adds: the question came from somewhere else than this machine."""
TRIES_A_MINUTE: Final = 20

type Trainer = Callable[[Request], None]


def own_page(request: Request, settings: Settings) -> None:
    """A POST from this site's page carries the page's header, and an Origin of this site if it has one."""
    origin = request.headers.get("origin", "").partition("://")[2]
    host = origin.rpartition(":")[0] if ":" in origin and not origin.endswith("]") else origin
    if request.headers.get(HEADER) != "1" or (origin and host not in (*LOOPBACK, *settings.allowed_hosts)):
        raise HTTPException(403)


def for_trainers(settings: Settings) -> Trainer:
    wrong, right = Few(TRIES_A_MINUTE, 60), settings.trainer_key.encode()

    def with_key(request: Request) -> None:
        if hmac.compare_digest(request.headers.get(TRAINER_HEADER, "").encode(), right):
            return
        if TRAINER_HEADER in request.headers and not wrong():
            raise HTTPException(429, headers={"Retry-After": "60"})
        raise HTTPException(401)

    def here(request: Request) -> None:
        if any(name in request.headers for name in PASSED_ON):
            raise HTTPException(404)

    def nobody(_: Request) -> None:
        raise HTTPException(404)

    return {TrainerDoor.KEY: with_key, TrainerDoor.OPEN: here, TrainerDoor.OFF: nobody}[settings.trainer_door]
