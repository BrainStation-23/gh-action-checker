"""The files a document can be saved as. A new one is a module with a `write` and one entry here."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from datetime import datetime
from typing import Final

from app.enums import DocumentFormat
from app.modules.reports.documents.files import docx, pages, pdf, texts, xlsx
from app.modules.reports.documents.model import Document
from app.modules.reports.writer import writers
from app.support.say import Say

type Write = Callable[[Document, Say, datetime], bytes]

WRITES: Final[Mapping[DocumentFormat, Write]] = {
    DocumentFormat.PDF: pdf.write,
    DocumentFormat.XLSX: xlsx.write,
    DocumentFormat.DOCX: docx.write,
    DocumentFormat.HTML: pages.write,
    DocumentFormat.MD: texts.markdown,
    DocumentFormat.TXT: texts.plain,
}
WRITERS: Final = writers(WRITES)
