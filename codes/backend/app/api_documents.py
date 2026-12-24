"""The addresses of the results and the question paper as files."""

from __future__ import annotations

from datetime import datetime

from fastapi import HTTPException, Request, Response

from app.contracts import BadQuestion, DocumentSource, File, Wanted
from app.enums import ApiPart, DocumentFormat, DocumentName, Lang, Missing
from app.routes import Routes, saved_as
from app.shown import UNSEEN, Shown


def _moment(until: str) -> str:
    """By the clock of this server's place."""
    try:
        return datetime.fromisoformat(until).astimezone().isoformat() if until else ""
    except (ValueError, OverflowError):
        raise BadQuestion("until") from None


def _given(file: File | None) -> Response:
    if not file:
        raise HTTPException(404)
    return saved_as(file)


def _keys(of: str) -> tuple[str, ...]:
    return tuple(dict.fromkeys(filter(None, of.split(","))))


def add_documents(routes: Routes, documents: DocumentSource, shown: Shown) -> None:
    @routes.get("/api/documents/{name}/file.{form}", "document_file", ApiPart.REPORTS, 403, 404, 422, also=(UNSEEN,))
    def document(
        request: Request,
        name: DocumentName,
        form: DocumentFormat,
        module: str = "",
        of: str = "",
        until: str = "",
        missing: Missing = Missing.OUT,
        lang: Lang = Lang.EN,
    ) -> Response:
        """`of` lists learners or projects, with a comma between."""
        if name is DocumentName.RESULTS:
            shown(request)
        address = str(request.base_url).rstrip("/")
        wanted = Wanted(module, _keys(of), _moment(until), missing, address)
        return _given(documents.file(name, lang, wanted, form))

    @routes.get("/api/documents/deadline.ics", "deadline", ApiPart.REPORTS, 404, 422)
    def deadline(until: str, module: str = "", of: str = "", lang: Lang = Lang.EN) -> Response:
        return _given(documents.deadline(lang, Wanted(module, _keys(of), _moment(until))))
