"""A report as a Word file: headings, what it was narrowed by, and a table whose first row comes back on every page."""

from __future__ import annotations

import io
import zipfile
from collections.abc import Iterator, Sequence
from typing import Final
from xml.sax.saxutils import escape

from app.modules.reports.columns import NUMBERS, Row
from app.modules.reports.draw import OFFICE_FONT
from app.modules.reports.draw.paint import color, hexed, soft
from app.modules.reports.files.sheet import Sheet
from app.modules.reports.files.tints import tint
from app.modules.reports.files.widths import forced, needs, shared

SPACE: Final = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
HEAD: Final = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
FONTS: Final = f'<w:rFonts w:ascii="{OFFICE_FONT}" w:hAnsi="{OFFICE_FONT}" w:cs="Nirmala UI"/>'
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
    f'<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr>{FONTS}</w:rPr></w:style>'
    '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/>'
    '<w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="36"/><w:szCs w:val="36"/></w:rPr></w:style>'
    "</w:styles>"
)
PAGE: Final = '<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr>'
WIDTH: Final = 15138
PAD: Final = 80
SIZES: Final = (17, 15, 14, 13, 12)
"""A table with many columns is written smaller. Half points."""
SOFT: Final = hexed(color("ink-3"))
SUNK: Final = hexed(color("sunk"))
LINE: Final = "".join(f'<w:{side} w:val="single" w:sz="4" w:space="0" w:color="DEE0E6"/>' for side in ("top", "bottom", "insideH"))


def _run(text: str, *, bold: bool = False, ink: str = "", size: int = 0) -> str:
    look = f"{FONTS}{'<w:b/><w:bCs/>' if bold else ''}{f'<w:color w:val="{ink}"/>' if ink else ''}{f'<w:sz w:val="{size}"/><w:szCs w:val="{size}"/>' if size else ''}"
    return f'<w:r><w:rPr>{look}</w:rPr><w:t xml:space="preserve">{escape(text)}</w:t></w:r>'


def _paragraph(text: str, style: str = "", *, right: bool = False, bold: bool = False, ink: str = "", size: int = 0) -> str:
    about = f"{f'<w:pStyle w:val="{style}"/>' if style else ''}{'<w:jc w:val="right"/>' if right else ''}"
    return f"<w:p><w:pPr>{about}</w:pPr>{_run(text, bold=bold, ink=ink, size=size)}</w:p>"


def _wide(text: str, bold: bool, size: int) -> float:
    """About how wide a text is in Word, in twentieths of a point: nothing here can measure its font."""
    return sum(0.3 if letter in "ilj.,:;|()/ " else 0.72 if letter.isupper() else 0.55 for letter in text) * size * 10 * (1.08 if bold else 1)


def _fit(sheet: Sheet) -> tuple[int, list[int]]:
    """The size of the text, in half points, and the width of each column."""
    for size in SIZES:
        asked = needs(sheet, lambda text, bold, of=size: _wide(text, bold, of), 2 * PAD, 2500)  # type: ignore[misc]
        if widths := shared(asked, WIDTH):
            return size, [int(width) for width in widths]
    return SIZES[-1], [int(width) for width in forced(asked, WIDTH)]


def _cell(text: str, width: int, *, right: bool, bold: bool, size: int, hue: str = "", fill: str = "") -> str:
    ground = hexed(soft(color(hue), 0.2)) if hue else fill
    shade = f'<w:shd w:val="clear" w:color="auto" w:fill="{ground}"/>' if ground else ""
    written = _paragraph(text, right=right, bold=bold, size=size, ink=hexed(color(f"{hue}-ink")) if hue else "")
    return f'<w:tc><w:tcPr><w:tcW w:w="{width}" w:type="dxa"/>{shade}</w:tcPr>{written}</w:tc>'


def _table(sheet: Sheet) -> Iterator[str]:
    size, widths = _fit(sheet)
    columns = sheet.table.columns

    def line(cells: Sequence[str], row: Row | None = None, *, first: bool = False) -> str:
        about = "<w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>" if first else "<w:trPr><w:cantSplit/></w:trPr>"
        made = (
            _cell(
                text,
                width,
                right=column.kind in NUMBERS,
                bold=row is None or column.key == "learner",
                size=size,
                hue=tint(sheet, column.key, row.get(column.key)) if row else "",
                fill=SUNK if first else "",
            )
            for text, width, column in zip(cells, widths, columns, strict=True)
        )
        return f"<w:tr>{about}{''.join(made)}</w:tr>"

    yield f'<w:tbl><w:tblPr><w:tblW w:w="{sum(widths)}" w:type="dxa"/><w:tblBorders>{LINE}</w:tblBorders><w:tblLayout w:type="fixed"/>'
    yield f'<w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="{PAD}" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="{PAD}" w:type="dxa"/></w:tblCellMar></w:tblPr>'
    yield f"<w:tblGrid>{''.join(f'<w:gridCol w:w="{width}"/>' for width in widths)}</w:tblGrid>"
    yield line(sheet.heads, first=True)
    yield from (line(sheet.cells(row), row) for row in sheet.rows)
    if sheet.totals:
        yield line(sheet.total_cells())
    yield "</w:tbl>"


def _section(sheet: Sheet) -> Iterator[str]:
    yield _paragraph(sheet.title, "Heading1")
    yield _paragraph(sheet.about, ink=SOFT)
    yield from (_paragraph(f"{name}: {value}", ink=SOFT) for name, value in sheet.filters())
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
