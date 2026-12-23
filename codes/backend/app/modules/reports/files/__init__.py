"""The files a report can be saved as. A new one is a module with a `write` and one entry here."""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from typing import Final

from app.enums import ExportFormat
from app.modules.reports.files import docx, pages, pdf, texts, xlsx
from app.modules.reports.files.sheet import Sheet


ZIP: Final = "application/zip"


@dataclass(frozen=True, slots=True)
class Writer:
    media: str
    write: Callable[[Sequence[Sheet]], bytes]
    apart: bool = False
    """A format that holds one table: several reports come as files in a zip."""


WRITERS: Final[Mapping[ExportFormat, Writer]] = {
    ExportFormat.XLSX: Writer("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", xlsx.write),
    ExportFormat.PDF: Writer("application/pdf", pdf.write),
    ExportFormat.MD: Writer("text/markdown; charset=utf-8", texts.markdown),
    ExportFormat.CSV: Writer("text/csv; charset=utf-8", texts.as_csv, apart=True),
    ExportFormat.TSV: Writer("text/tab-separated-values; charset=utf-8", texts.as_tsv, apart=True),
    ExportFormat.JSON: Writer("application/json", texts.as_json),
    ExportFormat.YAML: Writer("application/yaml; charset=utf-8", texts.as_yaml),
    ExportFormat.DOCX: Writer("application/vnd.openxmlformats-officedocument.wordprocessingml.document", docx.write),
    ExportFormat.HTML: Writer("text/html; charset=utf-8", pages.write),
}
