"""A report as a Word file: headings, what it was narrowed by, and a table whose first row comes back on every page."""

from __future__ import annotations

import io
import zipfile
from collections.abc import Iterator, Sequence
from typing import Final
from xml.sax.saxutils import escape

from app.modules.reports.columns import NUMBERS
from app.modules.reports.files.sheet import Sheet

SPACE: Final = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
HEAD: Final = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
FONTS: Final = '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Nirmala UI"/>'
TYPES: Final = (
    f'{HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    '<Default Extension="xml" ContentType="application/xml"/>'
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'
)
KIND: Final = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
LINKS: Final = f'{HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="one" Type="{KIND}/{{}}" Target="{{}}"/></Relationships>'
STYLES: Final = (
    f"{HEAD}<w:styles {SPACE}><w:docDefaults><w:rPrDefault><w:rPr>{FONTS}<w:sz w:val=\"18\"/><w:szCs w:val=\"18\"/></w:rPr></w:rPrDefault></w:docDefaults>"
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>'
    '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/>'
    '<w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="36"/><w:szCs w:val="36"/></w:rPr></w:style>'
    "</w:styles>"
)
PAGE: Final = '<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr>'
WIDTH: Final = 15138
LINE: Final = "".join(f'<w:{side} w:val="single" w:sz="4" w:space="0" w:color="DEE0E6"/>' for side in ("top", "bottom", "insideH"))


def _run(text: str, *, bold: bool = False, soft: bool = False) -> str:
    look = f"{'<w:b/><w:bCs/>' if bold else ''}{'<w:color w:val="5B606C"/>' if soft else ''}"
    return f'<w:r><w:rPr>{look}</w:rPr><w:t xml:space="preserve">{escape(text)}</w:t></w:r>'


def _paragraph(text: str, style: str = "", *, right: bool = False, bold: bool = False, soft: bool = False) -> str:
    about = f"{f'<w:pStyle w:val="{style}"/>' if style else ''}{'<w:jc w:val="right"/>' if right else ''}"
    return f"<w:p><w:pPr>{about}</w:pPr>{_run(text, bold=bold, soft=soft)}</w:p>"


def _widths(sheet: Sheet) -> list[int]:
    weights = [4 if column.wide else 1.4 if column.key == "learner" else 1 for column in sheet.table.columns]
    return [round(WIDTH * weight / sum(weights)) for weight in weights]


def _table(sheet: Sheet) -> Iterator[str]:
    widths = _widths(sheet)
    rights = [column.kind in NUMBERS for column in sheet.table.columns]

    def line(cells: Sequence[str], *, bold: bool = False, first: bool = False) -> str:
        about = "<w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>" if first else "<w:trPr><w:cantSplit/></w:trPr>"
        fill = '<w:shd w:val="clear" w:color="auto" w:fill="F5F6F8"/>' if first else ""
        made = (
            f'<w:tc><w:tcPr><w:tcW w:w="{width}" w:type="dxa"/>{fill}</w:tcPr>{_paragraph(cell, right=right, bold=bold)}</w:tc>'
            for cell, width, right in zip(cells, widths, rights, strict=True)
        )
        return f"<w:tr>{about}{''.join(made)}</w:tr>"

    yield f'<w:tbl><w:tblPr><w:tblW w:w="{WIDTH}" w:type="dxa"/><w:tblBorders>{LINE}</w:tblBorders><w:tblLayout w:type="fixed"/>'
    yield '<w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr>'
    yield f"<w:tblGrid>{''.join(f'<w:gridCol w:w="{width}"/>' for width in widths)}</w:tblGrid>"
    yield line(sheet.heads, bold=True, first=True)
    yield from (line(sheet.cells(row)) for row in sheet.rows)
    if sheet.totals:
        yield line(sheet.total_cells(), bold=True)
    yield "</w:tbl>"


def _section(sheet: Sheet) -> Iterator[str]:
    yield _paragraph(sheet.title, "Heading1")
    yield _paragraph(sheet.about, soft=True)
    yield from (_paragraph(f"{name}: {value}", soft=True) for name, value in sheet.filters())
    yield _paragraph("")
    yield from _table(sheet)
    yield _paragraph("")


def write(sheets: Sequence[Sheet]) -> bytes:
    body = "".join(part for sheet in sheets for part in _section(sheet))
    box = io.BytesIO()
    with zipfile.ZipFile(box, "w", zipfile.ZIP_DEFLATED) as held:
        held.writestr("[Content_Types].xml", TYPES)
        held.writestr("_rels/.rels", LINKS.format("officeDocument", "word/document.xml"))
        held.writestr("word/_rels/document.xml.rels", LINKS.format("styles", "styles.xml"))
        held.writestr("word/styles.xml", STYLES)
        held.writestr("word/document.xml", f"{HEAD}<w:document {SPACE}><w:body>{body}{PAGE}</w:body></w:document>")
    return box.getvalue()
