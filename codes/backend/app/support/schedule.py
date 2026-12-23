"""When the daily check starts: the cron line of its workflow, read from the repo's own file."""

from __future__ import annotations

import re
from typing import Final

from app.settings import ROOT
from app.support.reading import READER

WORKFLOW: Final = ROOT / ".github" / "workflows" / "check-all.yml"
CRON: Final = re.compile(r"^\s*-\s*cron:\s*[\"']([^\"']+)", re.MULTILINE)


def schedule() -> str:
    """The cron line, in UTC. Empty when the file is not at hand or names none."""
    found = CRON.search(READER.text(WORKFLOW) or "")
    return found[1] if found else ""
