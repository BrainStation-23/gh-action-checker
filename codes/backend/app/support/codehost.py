"""The code host in force: its names, addresses and links, from resources/config/hosts.yml."""

from __future__ import annotations

import re
from collections.abc import Mapping
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Final, Self
from urllib.parse import urlsplit

from app.enums import FaultKind, HostKind, HostLink, Lang

FILE: Final = Path(__file__).resolve().parents[2] / "resources" / "config" / "hosts.yml"
USUAL: Final = HostKind.GITHUB
ADDRESS: Final = re.compile(r"https?://[A-Za-z0-9.-]+(:\d+)?(/[\w./-]*)?")


def _origin(address: str) -> str:
    parts = urlsplit(address)
    return f"{parts.scheme}://{parts.netloc}"


@dataclass(frozen=True, slots=True)
class CodeHost:
    key: str
    name: str
    runs: str
    own: Mapping[str, Mapping[str, str]]
    speaks: str
    icon: str
    runs_icon: str
    web: str
    api: str
    raw: str
    avatar: str
    links: Mapping[str, str]

    @classmethod
    def read(cls, key: str) -> Self:
        """The host by its key; an unknown key gives the usual one. One that is not understood is never asked: a token must not reach another host."""
        from app.support.reading import READER  # it needs the settings, and they need this file

        every = READER.yaml(FILE)
        found = key if key in every else USUAL
        if not every:
            return cls.silent(key or USUAL)
        try:
            return cls._of(found, every[found])
        except (AttributeError, KeyError, TypeError, ValueError) as error:
            READER.blame(FILE, FaultKind.SHAPE, error=error)
            return cls.silent(found)

    @classmethod
    def silent(cls, key: str) -> Self:
        """A host without an address: the pages stand, and nothing is asked."""
        return cls(key, key, key, {}, USUAL, "cube", "cube", "", "", "", "", dict.fromkeys(HostLink, ""))

    @classmethod
    def _of(cls, found: str, told: Mapping[str, Any]) -> Self:
        entry = {("runs_icon" if name == "runsIcon" else name): value for name, value in told.items()}
        host = cls(key=found, own={lang: entry.pop(lang) for lang in Lang if lang in entry}, **entry)
        if not host.web or not host.api or not set(HostLink) <= set(host.links):
            raise ValueError(f"hosts.yml: {found} lacks an address")
        for address in filter(None, (host.web, host.api, host.raw)):
            if not ADDRESS.fullmatch(address):
                raise ValueError(f"hosts.yml: {found} has a wrong address")
        return host

    def clone(self, repo: str) -> str:
        return f"{self.web}/{repo}.git"

    def asked(self) -> list[str]:
        """The origins a reader's browser asks for code and commits."""
        return sorted({_origin(address) for address in (self.api, self.raw) if address})

    def pictures(self) -> list[str]:
        return sorted({_origin(address) for address in (self.api, self.raw, self.avatar) if address})

    def named(self, lang: Lang) -> tuple[str, str]:
        """What the pages of a language call the host, and its checks."""
        names = self.own.get(lang, {})
        return names.get("name", self.name), names.get("runs", self.runs)

    def look(self, lang: Lang) -> dict[str, object]:
        """What the pages are told of it."""
        told = asdict(self)
        told.pop("own")
        told["runsIcon"] = told.pop("runs_icon")
        name, runs = self.named(lang)
        return {**told, "name": name, "runs": runs, "links": dict(self.links)}
