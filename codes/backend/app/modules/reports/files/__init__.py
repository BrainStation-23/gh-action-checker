"""The files a report can be saved as. A new one is a module with a `write` and one entry here."""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from typing import Final

from app.enums import ExportFormat
from app.modules.reports.files import docx, pages, pdf, texts, xlsx
from app.modules.reports.files.sheet import Sheet
from app.modules.reports.writer import writers

type Write = Callable[[Sequence[Sheet]], bytes]

WRITES: Final[Mapping[ExportFormat, Write]] = {
    ExportFormat.XLSX: xlsx.write,
    ExportFormat.PDF: pdf.write,
    ExportFormat.MD: texts.markdown,
    ExportFormat.CSV: texts.as_csv,
    ExportFormat.TSV: texts.as_tsv,
    ExportFormat.JSON: texts.as_json,
    ExportFormat.YAML: texts.as_yaml,
    ExportFormat.DOCX: docx.write,
    ExportFormat.HTML: pages.write,
}
WRITERS: Final = writers(WRITES)
