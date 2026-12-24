"""The plain formats: Markdown, CSV, TSV, JSON and YAML."""

from __future__ import annotations

import csv
import io
import json
import re
import zipfile
from collections.abc import Callable, Sequence
from typing import Final

import yaml

from app.contracts import Json
from app.modules.reports.columns import NUMBERS, TIMES
from app.modules.reports.files.sheet import Sheet

FORMULA: Final = re.compile(r"^[=+\-@\t\r]")
SPECIAL: Final = re.compile(r"([\\|`*_<>\[\]])")


def safe(text: str) -> str:
    """A spreadsheet runs a cell that starts like a formula, and these texts come from learners' repos."""
    return f"'{text}" if FORMULA.match(text) else text


def escaped(text: str) -> str:
    return SPECIAL.sub(r"\\\1", " ".join(text.split()))


def table_line(cells: Sequence[str]) -> str:
    return f"| {' | '.join(cells)} |"


def markdown(sheets: Sequence[Sheet]) -> bytes:
    return "\n".join(_page(sheet) for sheet in sheets).encode()


def _page(sheet: Sheet) -> str:
    marks = ["---:" if column.kind in NUMBERS else "---" for column in sheet.table.columns]
    lines = [f"# {sheet.title}", "", sheet.about, ""]
    lines += [f"- {name}: {escaped(value)}" for name, value in sheet.filters()]
    lines += ["", table_line(sheet.heads), table_line(marks)]
    lines += [table_line([escaped(cell) for cell in sheet.cells(row)]) for row in sheet.rows]
    if any(sheet.totals):
        lines.append(table_line([f"**{cell}**" if cell else "" for cell in sheet.total_cells()]))
    return "\n".join(lines) + "\n"


def as_csv(sheets: Sequence[Sheet]) -> bytes:
    return _apart(sheets, "csv", lambda sheet: _cells(sheet, ","))


def as_tsv(sheets: Sequence[Sheet]) -> bytes:
    return _apart(sheets, "tsv", lambda sheet: _cells(sheet, "\t"))


def _apart(sheets: Sequence[Sheet], end: str, write: Callable[[Sheet], bytes]) -> bytes:
    """One table is the file itself; several are a zip of files."""
    if len(sheets) == 1:
        return write(sheets[0])
    box = io.BytesIO()
    with zipfile.ZipFile(box, "w", zipfile.ZIP_DEFLATED) as held:
        for sheet in sheets:
            held.writestr(f"{sheet.table.name}.{end}", write(sheet))
    return box.getvalue()


def _cells(sheet: Sheet, between: str) -> bytes:
    text = io.StringIO()
    out = csv.writer(text, delimiter=between)
    out.writerow([safe(head) for head in sheet.heads])
    for row in sheet.rows:
        out.writerow(
            [
                row.get(column.key)
                if column.kind in NUMBERS
                else str(row.get(column.key) or "")[:16].replace("T", " ")
                if column.kind in TIMES
                else safe("" if row.get(column.key) is None else sheet.text(column, row[column.key]))
                for column in sheet.table.columns
            ]
        )
    return text.getvalue().encode("utf-8-sig")


def as_json(sheets: Sequence[Sheet]) -> bytes:
    told = [_told(sheet) for sheet in sheets]
    return json.dumps(told[0] if len(told) == 1 else {"reports": told}, ensure_ascii=False, indent=1).encode()


def as_yaml(sheets: Sequence[Sheet]) -> bytes:
    plain = json.loads(as_json(sheets))
    return str(yaml.safe_dump(plain, allow_unicode=True, sort_keys=False, width=160)).encode()


def _told(sheet: Sheet) -> Json:
    keys = [column.key for column in sheet.table.columns]
    return {
        "report": str(sheet.table.name),
        "made": sheet.made.isoformat(timespec="seconds"),
        "filters": dict(sheet.filters()),
        "columns": dict(zip(keys, sheet.heads, strict=True)),
        "totals": dict(sheet.totals),
        "labels": {key: labels for key, labels in sheet.table.labels.items() if key in keys},
        "rows": [{key: row.get(key) for key in keys} for row in sheet.rows],
    }
