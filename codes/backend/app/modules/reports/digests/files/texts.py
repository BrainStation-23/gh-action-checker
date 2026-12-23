"""A drawn report in the plain formats: Markdown, CSV, TSV, JSON and YAML."""

from __future__ import annotations

import csv
import io
import json
import zipfile
from datetime import datetime
from typing import Final

import yaml

from app.contracts import Json
from app.modules.reports.digests.files.rows import Cell, Laid, tables
from app.modules.reports.digests.model import Digest, plain
from app.modules.reports.digests.say import Say
from app.modules.reports.files.texts import escaped, safe

BAR: Final = 10


def markdown(digest: Digest, say: Say, made: datetime) -> bytes:
    lines = [f"# {escaped(digest.title)}", "", escaped(digest.about), "", f"**{escaped(digest.says)}** {escaped(digest.more)}", ""]
    for laid in tables(say, digest)[1:]:
        lines += [f"## {laid.title}", "", *([escaped(laid.says), ""] if laid.says else [])]
        lines += [_line(laid.heads), _line(tuple("---:" if _counted(laid, at) else "---" for at in range(len(laid.heads))))]
        lines += [_line(tuple(_shown(say, laid, at, cell) for at, cell in enumerate(row))) for row in laid.rows]
        lines.append("")
    lines += [*(escaped(text) for text in digest.left), "", " · ".join(text for text in (digest.checked, say.full_day(made.isoformat())) if text), ""]
    return "\n".join(lines).encode()


def _counted(laid: Laid, at: int) -> bool:
    return all(isinstance(row[at], int | float | None) for row in laid.rows)


def _line(cells: tuple[str, ...]) -> str:
    return f"| {' | '.join(cells)} |"


def _shown(say: Say, laid: Laid, at: int, cell: Cell) -> str:
    if cell is None:
        return ""
    if isinstance(cell, str):
        return escaped(cell)
    if at not in laid.shares:
        return say.number(cell)
    full = round(min(100, cell) / 100 * BAR)
    return f"{'▰' * full}{'▱' * (BAR - full)} {say.number(cell)}%"


def as_csv(digest: Digest, say: Say, made: datetime) -> bytes:
    return _zipped(digest, say, "csv", ",")


def as_tsv(digest: Digest, say: Say, made: datetime) -> bytes:
    return _zipped(digest, say, "tsv", "\t")


def _zipped(digest: Digest, say: Say, end: str, between: str) -> bytes:
    box = io.BytesIO()
    with zipfile.ZipFile(box, "w", zipfile.ZIP_DEFLATED) as held:
        for at, laid in enumerate(tables(say, digest)):
            text = io.StringIO()
            out = csv.writer(text, delimiter=between)
            out.writerow([safe(head) for head in laid.heads])
            out.writerows([safe(cell) if isinstance(cell, str) else cell for cell in row] for row in laid.rows)
            held.writestr(f"{at:02}-{laid.key}.{end}", text.getvalue().encode("utf-8-sig"))
    return box.getvalue()


def _told(digest: Digest, made: datetime) -> Json:
    return {"made": made.isoformat(timespec="seconds"), **plain(digest)}


def as_json(digest: Digest, say: Say, made: datetime) -> bytes:
    return json.dumps(_told(digest, made), ensure_ascii=False, indent=1).encode()


def as_yaml(digest: Digest, say: Say, made: datetime) -> bytes:
    return str(yaml.safe_dump(json.loads(as_json(digest, say, made)), allow_unicode=True, sort_keys=False, width=160)).encode()
