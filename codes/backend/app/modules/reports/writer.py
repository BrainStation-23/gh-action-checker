"""What writes a file of a kind, and what each kind is called on the web: for reports, drawn reports and documents."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Final

from app.enums import DocumentFormat, ExportFormat

ZIP: Final = "application/zip"
OFFICE: Final = "application/vnd.openxmlformats-officedocument"
MEDIA: Final[Mapping[str, str]] = {
    ExportFormat.XLSX: f"{OFFICE}.spreadsheetml.sheet",
    ExportFormat.PDF: "application/pdf",
    ExportFormat.MD: "text/markdown; charset=utf-8",
    ExportFormat.CSV: "text/csv; charset=utf-8",
    ExportFormat.TSV: "text/tab-separated-values; charset=utf-8",
    ExportFormat.JSON: "application/json",
    ExportFormat.YAML: "application/yaml; charset=utf-8",
    ExportFormat.DOCX: f"{OFFICE}.wordprocessingml.document",
    ExportFormat.HTML: "text/html; charset=utf-8",
    DocumentFormat.TXT: "text/plain; charset=utf-8",
}
ONE_TABLE: Final = frozenset({ExportFormat.CSV, ExportFormat.TSV})


@dataclass(frozen=True, slots=True)
class Writer[**Asked]:
    media: str
    write: Callable[Asked, bytes]
    apart: bool
    """A format that holds one table: several come as files in a zip."""


def writers[Form: (ExportFormat, DocumentFormat), **Asked](writes: Mapping[Form, Callable[Asked, bytes]]) -> Mapping[Form, Writer[Asked]]:
    """Each format with its writer. What it is called and how it is packed is the same whatever is written."""
    return {form: Writer(MEDIA[form], write, form in ONE_TABLE) for form, write in writes.items()}
