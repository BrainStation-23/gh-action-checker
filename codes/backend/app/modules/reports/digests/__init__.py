"""The two drawn reports. Each is one answer: the page draws it, and every file is written from it."""

from __future__ import annotations

from app.contracts import Json
from app.enums import DigestName
from app.modules.reports.columns import Facts
from app.modules.reports.digests.group import group_digest
from app.modules.reports.digests.model import Digest
from app.modules.reports.digests.say import Say
from app.modules.reports.digests.student import student_digest


def digest(facts: Facts, say: Say, name: DigestName, key: str) -> Digest | None:
    """A group by its key, the current one without it; a person by their id."""
    if name == DigestName.GROUP:
        module: Json | None = next((one for one in facts.modules if key in ("", one["key"])), None)
        return group_digest(facts, say, module) if module else None
    pairs = ((module, learner) for module in facts.modules for learner in module["learners"] if learner["id"] == key)
    found = next(pairs, None)
    return student_digest(facts, say, *found) if found else None
