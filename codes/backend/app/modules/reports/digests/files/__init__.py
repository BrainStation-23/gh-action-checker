"""The files a drawn report can be saved as. A new one is a module with a `write` and one entry here."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import datetime
from typing import Final

from app.enums import ExportFormat
from app.modules.reports.digests.files import docx, pages, pdf, texts, xlsx
from app.modules.reports.digests.model import Digest
from app.modules.reports.digests.say import Say
from app.modules.reports.files import WRITERS

type Write = Callable[[Digest, Say, datetime], bytes]


@dataclass(frozen=True, slots=True)
class Drawn:
    media: str
    write: Write
    apart: bool = False
    """A format that holds one table: the parts come as files in a zip."""


WRITES: Final[Mapping[ExportFormat, Write]] = {
    ExportFormat.PDF: pdf.write,
    ExportFormat.XLSX: xlsx.write,
    ExportFormat.DOCX: docx.write,
    ExportFormat.HTML: pages.write,
    ExportFormat.MD: texts.markdown,
    ExportFormat.CSV: texts.as_csv,
    ExportFormat.TSV: texts.as_tsv,
    ExportFormat.JSON: texts.as_json,
    ExportFormat.YAML: texts.as_yaml,
}
DRAWN: Final[Mapping[ExportFormat, Drawn]] = {form: Drawn(WRITERS[form].media, write, WRITERS[form].apart) for form, write in WRITES.items()}
