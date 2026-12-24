"""The parts a Word file is put together from: text, tables, pictures, and the zip that holds them."""

from __future__ import annotations

import io
import re
import zipfile
from collections.abc import Iterable, Sequence
from typing import Final
from xml.sax.saxutils import escape, quoteattr

from app.modules.reports.draw import OFFICE_FONT
from app.modules.reports.draw.paint import Color, color, hexed

HEAD: Final = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
KIND: Final = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
SPACE: Final = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
FONTS: Final = f'<w:rFonts w:ascii="{OFFICE_FONT}" w:hAnsi="{OFFICE_FONT}" w:cs="Nirmala UI"/>'
TWIPS: Final = 56.693
"""In a millimetre."""
EMUS: Final = 36000
PACKAGE: Final = "http://schemas.openxmlformats.org/package/2006"
WORD: Final = "application/vnd.openxmlformats-officedocument.wordprocessingml"
DRAWN: Final = "http://schemas.openxmlformats.org/drawingml/2006"
TYPES: Final = (
    f'{HEAD}<Types xmlns="{PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    '<Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>'
    + "".join(
        f'<Override PartName="/word/{name}.xml" ContentType="{WORD}.{kind}+xml"/>'
        for name, kind in (("document", "document.main"), ("styles", "styles"), ("header1", "header"), ("footer1", "footer"))
    )
    + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'
)
RULES: Final = "".join(f'<w:{side} w:val="single" w:sz="4" w:space="0" w:color="{hexed(color("line"))}"/>' for side in ("bottom", "insideH"))
TITLES: Final = (("Heading1", "heading 1", 0, 26), ("Heading2", "heading 2", 1, 25))
PORTRAIT: Final = (210.0, 297.0)
EDGE: Final = {"top": 20.0, "right": 14.0, "bottom": 17.0, "left": 14.0, "header": 9.0, "footer": 8.0}


def twips(millimetres: float) -> int:
    return round(millimetres * TWIPS)


CONTROLS: Final = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]")
"""Letters that no XML may hold."""


def run(text: str, size: float = 9, *, bold: bool = False, ink: str = "ink", fill: Color | None = None) -> str:
    """`fill` washes the ground of the words alone, as a pill does on the page."""
    if not text:
        return ""
    look = f'{"<w:b/><w:bCs/>" if bold else ""}<w:color w:val="{hexed(color(ink))}"/><w:sz w:val="{round(size * 2)}"/><w:szCs w:val="{round(size * 2)}"/>'
    if fill:
        look += f'<w:shd w:val="clear" w:color="auto" w:fill="{hexed(fill)}"/>'
    return f'<w:r><w:rPr>{look}</w:rPr><w:t xml:space="preserve">{escape(CONTROLS.sub("", text))}</w:t></w:r>'


def field(name: str, size: float, ink: str) -> str:
    """A number that Word counts itself: the page, or how many there are."""
    look = f'<w:rPr><w:color w:val="{hexed(color(ink))}"/><w:sz w:val="{round(size * 2)}"/></w:rPr>'
    return f'<w:fldSimple w:instr="{name}"><w:r>{look}<w:t>1</w:t></w:r></w:fldSimple>'


def pages(says: str) -> tuple[str, ...]:
    """ "Page {n} of {all}", with the numbers counted by Word."""
    before, _, after = says.partition("{n}")
    between, _, end = after.partition("{all}")
    return (run(before, 8.5, ink="ink-3"), field("PAGE", 8.5, "ink-3"), run(between, 8.5, ink="ink-3"), field("NUMPAGES", 8.5, "ink-3"), run(end, 8.5, ink="ink-3"))


def paragraph(*runs: str, style: str = "", align: str = "", before: float = 0, after: float = 0, keep: bool = False, edge: bool = False, tab: float = 0, page: bool = False) -> str:
    """`edge` draws a thin line over it, `keep` holds it on the page of what follows, `page` starts a new one."""
    about = (
        (f'<w:pStyle w:val="{style}"/>' if style else "")
        + ("<w:keepNext/>" if keep else "")
        + ("<w:pageBreakBefore/>" if page else "")
        + (f'<w:pBdr><w:top w:val="single" w:sz="4" w:space="10" w:color="{hexed(color("line"))}"/></w:pBdr>' if edge else "")
        + (f'<w:tabs><w:tab w:val="right" w:pos="{twips(tab)}"/></w:tabs>' if tab else "")
        + f'<w:spacing w:before="{round(before * 20)}" w:after="{round(after * 20)}"/>'
        + (f'<w:jc w:val="{align}"/>' if align else "")
    )
    return f"<w:p><w:pPr>{about}</w:pPr>{''.join(runs)}</w:p>"


def cell(width: float, *inside: str, fill: Color | None = None, span: int = 1, top: bool = False) -> str:
    look = (
        f'<w:tcW w:w="{twips(width)}" w:type="dxa"/>'
        + (f'<w:gridSpan w:val="{span}"/>' if span > 1 else "")
        + (f'<w:shd w:val="clear" w:color="auto" w:fill="{hexed(fill)}"/>' if fill else "")
        + ("" if top else '<w:vAlign w:val="center"/>')
    )
    return f"<w:tc><w:tcPr>{look}</w:tcPr>{''.join(inside) or paragraph()}</w:tc>"


def row(cells: Iterable[str], *, head: bool = False) -> str:
    """Never cut by the end of a page; a `head` comes back on the next one."""
    return f"<w:tr><w:trPr><w:cantSplit/>{'<w:tblHeader/>' if head else ''}</w:trPr>{''.join(cells)}</w:tr>"


def table(widths: Sequence[float], rows: Iterable[str], *, gap: float = 0, pad: tuple[float, float] = (0.6, 0.8), ruled: bool = False) -> str:
    """`ruled` draws a thin line under each row. `gap` parts the cells, so their fills stand on their own; `pad` is the room in a cell: up and across."""
    room = "".join(f'<w:{side} w:w="{twips(pad[0] if side in ("top", "bottom") else pad[1])}" w:type="dxa"/>' for side in ("top", "left", "bottom", "right"))
    return (
        f'<w:tbl><w:tblPr><w:tblW w:w="{sum(map(twips, widths))}" w:type="dxa"/>'
        + (f'<w:tblCellSpacing w:w="{twips(gap / 2)}" w:type="dxa"/>' if gap else "")
        + (f"<w:tblBorders>{RULES}</w:tblBorders>" if ruled else "")
        + f'<w:tblLayout w:type="fixed"/><w:tblCellMar>{room}</w:tblCellMar></w:tblPr>'
        + f"<w:tblGrid>{''.join(f'<w:gridCol w:w="{twips(width)}"/>' for width in widths)}</w:tblGrid>{''.join(rows)}</w:tbl>"
    )


class Package:
    """The file itself. A picture that comes back is held once."""

    def __init__(self) -> None:
        self._pictures: dict[bytes, int] = {}
        self._drawn = 0

    def picture(self, png: bytes, width: float, height: float, says: str) -> str:
        """A picture in the line of text, with the words a reader without eyes on it gets."""
        number = self._pictures.setdefault(png, len(self._pictures) + 1)
        self._drawn += 1
        size = f'cx="{round(width * EMUS)}" cy="{round(height * EMUS)}"'
        name = f'id="{self._drawn}" name="picture-{self._drawn}" descr={quoteattr(says)}'
        return (
            f'<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent {size}/><wp:docPr {name}/>'
            f'<a:graphic xmlns:a="{DRAWN}/main"><a:graphicData uri="{DRAWN}/picture"><pic:pic xmlns:pic="{DRAWN}/picture">'
            f'<pic:nvPicPr><pic:cNvPr {name}/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="picture{number}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
            f'<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext {size}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'
        )

    def pack(self, body: str, head: str, foot: str, title: str, lang: str, *, size: tuple[float, float] = PORTRAIT) -> bytes:
        names = f'{SPACE} xmlns:r="{KIND}" xmlns:wp="{DRAWN}/wordprocessingDrawing"'
        page = (
            '<w:sectPr><w:headerReference w:type="default" r:id="head"/><w:footerReference w:type="default" r:id="foot"/>'
            f'<w:pgSz w:w="{twips(size[0])}" w:h="{twips(size[1])}"{' w:orient="landscape"' if size[0] > size[1] else ""}/>'
            f'<w:pgMar {' '.join(f'w:{side}="{twips(room)}"' for side, room in EDGE.items())} w:gutter="0"/></w:sectPr>'
        )
        links = [("style", "styles", "styles.xml"), ("head", "header", "header1.xml"), ("foot", "footer", "footer1.xml")]
        links += [(f"picture{number}", "image", f"media/{number}.png") for number in self._pictures.values()]
        box = io.BytesIO()
        with zipfile.ZipFile(box, "w", zipfile.ZIP_DEFLATED) as held:
            held.writestr("[Content_Types].xml", TYPES)
            held.writestr("_rels/.rels", _links([("one", "officeDocument", "word/document.xml")], core=True))
            held.writestr("docProps/core.xml", _about(title, lang))
            held.writestr("word/_rels/document.xml.rels", _links(links))
            held.writestr("word/styles.xml", _styles(lang))
            held.writestr("word/header1.xml", f"{HEAD}<w:hdr {names}>{head}</w:hdr>")
            held.writestr("word/footer1.xml", f"{HEAD}<w:ftr {names}>{foot}</w:ftr>")
            held.writestr("word/document.xml", f"{HEAD}<w:document {names}><w:body>{body}{page}</w:body></w:document>")
            for png, number in self._pictures.items():
                held.writestr(f"word/media/{number}.png", png)
        return box.getvalue()


def _links(links: Sequence[tuple[str, str, str]], *, core: bool = False) -> str:
    about = f'<Relationship Id="about" Type="{PACKAGE}/relationships/metadata/core-properties" Target="docProps/core.xml"/>' if core else ""
    made = "".join(f'<Relationship Id="{key}" Type="{KIND}/{kind}" Target="{to}"/>' for key, kind, to in links)
    return f'{HEAD}<Relationships xmlns="{PACKAGE}/relationships">{made}{about}</Relationships>'


def _about(title: str, lang: str) -> str:
    names = f'xmlns:cp="{PACKAGE}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"'
    return f"{HEAD}<cp:coreProperties {names}><dc:title>{escape(title)}</dc:title><dc:language>{lang}</dc:language></cp:coreProperties>"


def _styles(lang: str) -> str:
    titles = "".join(
        f'<w:style w:type="paragraph" w:styleId="{key}"><w:name w:val="{name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:outlineLvl w:val="{level}"/></w:pPr>'
        f'<w:rPr><w:b/><w:bCs/><w:sz w:val="{size}"/><w:szCs w:val="{size}"/></w:rPr></w:style>'
        for key, name, level, size in TITLES
    )
    tongue = f'<w:lang w:val="{lang}" w:bidi="{lang}"/>'
    return (
        f'{HEAD}<w:styles {SPACE}><w:docDefaults><w:rPrDefault><w:rPr>{FONTS}<w:sz w:val="18"/><w:szCs w:val="18"/>{tongue}</w:rPr></w:rPrDefault></w:docDefaults>'
        f'<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr>{FONTS}</w:rPr></w:style>{titles}</w:styles>'
    )
