"""The kinds of API the app can read, by the name hosts.yml gives them in `speaks`."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Final

from app.enums import HostKind
from app.modules.host.facts import Dialect
from app.modules.host.github import GITHUB
from app.modules.host.gitlab import GITLAB

DIALECTS: Final[Mapping[str, Dialect]] = {HostKind.GITHUB: GITHUB, HostKind.GITLAB: GITLAB}
