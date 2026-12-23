"""Finds what a document is asked for, and gives it as a file in the language it was asked in."""

from __future__ import annotations

import threading
from datetime import UTC, datetime
from typing import Final

from app.contracts import BadQuestion, DocumentLibrary, File, Json, Wanted
from app.enums import DocumentFormat, DocumentName, Lang
from app.modules.reports.documents.calendar import calendar
from app.modules.reports.documents.everyone import EVERY, joined
from app.modules.reports.documents.files import WRITERS
from app.modules.reports.documents.model import Document
from app.modules.reports.documents.paper import Paper, instructions, projects
from app.modules.reports.documents.results import Group, results
from app.support.answers import Texts
from app.support.say import Say

PAPERS: Final = {DocumentName.QUESTIONS: projects, DocumentName.INSTRUCTIONS: instructions}


class Documents:
    def __init__(self, texts: Texts, library: DocumentLibrary) -> None:
        self._texts = texts
        self._library = library
        self._writing = threading.Lock()

    def file(self, name: DocumentName, lang: Lang, wanted: Wanted, form: DocumentFormat) -> File | None:
        say = Say(self._texts(lang), lang)
        document = self._results(say, wanted) if name == DocumentName.RESULTS else self._paper(name, say, wanted)
        if not document:
            return None
        writer = WRITERS[form]
        made = datetime.now(UTC).astimezone()
        with self._writing:
            body = writer.write(document, say, made)
        return File(f"{document.name}-{made:%Y-%m-%d}.{form}", writer.media, body)

    def deadline(self, lang: Lang, wanted: Wanted) -> File | None:
        paper = self._paper_of(Say(self._texts(lang), lang), wanted)
        if not paper:
            return None
        if not wanted.until:
            raise BadQuestion("until")
        title = f"{paper.module['title']}: {paper.guide['paper']['title']}"
        body = calendar(title, datetime.fromisoformat(wanted.until), [str(story["title"]) for _, story in paper.stories])
        return File("deadline.ics", "text/calendar; charset=utf-8", body)

    def _results(self, say: Say, wanted: Wanted) -> Document | None:
        """The learners in the order they were asked for, or everyone."""
        _, modules = self._library.current(say.lang)
        _, data = self._library.library(say.lang)
        module = joined(modules, wanted.missing, say) if wanted.module == EVERY else _named(modules, wanted.module)
        if not module:
            return None
        known: dict[str, Json] = {learner["id"]: learner for learner in module["learners"]}
        learners = [known[key] for key in wanted.of if key in known] if wanted.of else [*known.values()]
        return results(Group(say, module, learners, data["techs"], data["built"])) if learners else None

    def _paper(self, name: DocumentName, say: Say, wanted: Wanted) -> Document | None:
        paper = self._paper_of(say, wanted)
        return PAPERS[name](paper) if paper else None

    def _paper_of(self, say: Say, wanted: Wanted) -> Paper | None:
        _, data = self._library.library(say.lang)
        module = _named(data["guide"]["modules"], wanted.module)
        if not module:
            return None
        paper = Paper(say, data["guide"], module, wanted.of, wanted.until, wanted.address)
        return paper if paper.stories else None


def _named(modules: list[Json], key: str) -> Json | None:
    """The first one without a key."""
    return next((module for module in modules if key in ("", module["key"])), None)
