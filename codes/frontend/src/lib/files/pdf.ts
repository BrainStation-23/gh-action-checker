// A PDF written in the browser, no library. Text in Windows-1252 stays real text in Helvetica. A document with any
// other letter (Bangla, ৳) is drawn page by page with the browser's own fonts, so its letters join as they should.
import type { Block } from '@/lib/files/blocks'

interface Style {
  size: number
  bold?: boolean
  color?: string
  right?: boolean
}
interface Text extends Style {
  x: number
  y: number
  text: string
}
interface Rect {
  x: number
  y: number
  w: number
  h: number
  fill: string
}
type Page = (Text | Rect)[]

const PAGE = { width: 595.28, height: 841.89, side: 48, top: 54, bottom: 62 }
const WIDE = PAGE.width - PAGE.side * 2
const INK = '#1a1c26'
const SOFT = '#5a5f70'
const LINE = '#dcdee6'
const ACCENT = '#2f45c5'
const PIXELS = 2.2
const VECTOR = "Helvetica, Arial, 'Liberation Sans', sans-serif"
const DRAWN = "'Anek Bangla Variable', system-ui, sans-serif"
const LOOK = {
  title: { size: 20, lead: 25, before: 0, after: 4, bold: true, color: INK },
  h1: { size: 14, lead: 18, before: 16, after: 4, bold: true, color: ACCENT },
  h2: { size: 13, lead: 17, before: 4, after: 3, bold: true, color: INK },
  h3: { size: 10.5, lead: 14, before: 9, after: 2, bold: true, color: INK },
  p: { size: 10, lead: 14, before: 0, after: 5, color: INK },
  meta: { size: 9, lead: 12.5, before: 0, after: 1, color: SOFT },
} as const

const pen = document.createElement('canvas').getContext('2d')
const fontOf = (style: Style, family: string, scale = 1) => `${style.bold ? 700 : 400} ${style.size * scale}px ${family}`

function layout(blocks: Block[], family: string): Page[] {
  const pages: Page[] = [[]]
  let y = PAGE.top
  const put = (piece: Text | Rect) => pages[pages.length - 1]?.push(piece)
  const room = (height: number) => {
    if (y + height > PAGE.height - PAGE.bottom) {
      pages.push([])
      y = PAGE.top
    }
  }
  const measure = (text: string, style: Style) => {
    if (!pen) return text.length * style.size * 0.5
    pen.font = fontOf(style, family)
    return pen.measureText(text).width
  }
  const wrap = (text: string, style: Style, width: number): string[] => {
    const lines: string[] = []
    let line = ''
    for (let word of text.split(/\s+/).filter(Boolean)) {
      if (line && measure(`${line} ${word}`, style) <= width) {
        line += ` ${word}`
        continue
      }
      if (line) lines.push(line)
      while (measure(word, style) > width && word.length > 1) {
        let cut = word.length - 1
        while (cut > 1 && measure(word.slice(0, cut), style) > width) cut -= 1
        lines.push(word.slice(0, cut))
        word = word.slice(cut)
      }
      line = word
    }
    return line ? [...lines, line] : lines
  }
  const write = (text: string, style: Style, lead: number, x = PAGE.side, width = WIDE) => {
    for (const line of wrap(text, style, width)) {
      room(lead)
      y += lead
      put({ ...style, x, y, text: line })
    }
  }
  const table = (head: string[], rows: string[][], given?: number[]) => {
    const parts = given ?? head.map((_, at) => Math.min(60, Math.max(...[head, ...rows].map(row => row[at]?.length ?? 0), 4)))
    const all = parts.reduce((sum, part) => sum + part, 0)
    const widths = parts.map(part => (part / all) * WIDE)
    const row = (cells: string[], style: Style) => {
      const lines = cells.map((cell, at) => wrap(cell, style, (widths[at] ?? 40) - 8))
      const tall = Math.max(1, ...lines.map(one => one.length)) * 11.5 + 7
      room(tall)
      let x = PAGE.side
      lines.forEach((one, at) => {
        one.forEach((line, index) => put({ ...style, x, y: y + 11 + index * 11.5, text: line }))
        x += widths[at] ?? 0
      })
      y += tall
      put({ x: PAGE.side, y: y - 0.6, w: WIDE, h: 0.6, fill: LINE })
    }
    y += 4
    row(head, { size: 8.5, bold: true, color: SOFT })
    for (const cells of rows) row(cells, { size: 9, color: INK })
    y += 6
  }
  for (const block of blocks) {
    switch (block.kind) {
      case 'split':
        pages.push([])
        y = PAGE.top
        break
      case 'rule':
        y += 8
        put({ x: PAGE.side, y, w: WIDE, h: 0.8, fill: LINE })
        y += 4
        break
      case 'table':
        table(block.head, block.rows, block.widths)
        break
      case 'code':
        y += 4
        for (const line of block.text.split('\n')) {
          const lead = (/^ */.exec(line)?.[0].length ?? 0) * 4.4
          room(11)
          if (!line.trim()) {
            y += 7
            continue
          }
          write(line, { size: 8.5, color: SOFT }, 11, PAGE.side + 22 + lead, WIDE - 22 - lead)
        }
        y += 6
        break
      case 'item': {
        room(28)
        const top = y
        write(block.text, { size: 10, color: INK }, 14, PAGE.side + 22, WIDE - 22)
        if (y > top) put({ size: 10, bold: true, color: ACCENT, x: PAGE.side, y: top + 14, text: block.label })
        if (block.note) write(block.note, { size: 9, color: SOFT }, 12, PAGE.side + 22, WIDE - 22)
        y += 4
        break
      }
      default: {
        const look = LOOK[block.kind]
        y += y > PAGE.top ? look.before : 0
        room(look.lead * 3)
        write(block.text, look, look.lead)
        y += look.after
      }
    }
  }
  return pages
}

const MAP: Record<string, number> = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153 }
const byteOf = (char: string) => {
  const code = char.codePointAt(0) ?? 63
  return code < 128 || (code >= 160 && code < 256) ? code : MAP[char]
}
const isPlain = (text: string) => [...text.replaceAll('→', '->').replaceAll('−', '-')].every(char => byteOf(char) !== undefined)
const escaped = (text: string) =>
  [...text.replaceAll('→', '->').replaceAll('−', '-')]
    .map(char => String.fromCharCode(byteOf(char) ?? 63))
    .join('')
    .replace(/[\\()]/g, char => `\\${char}`)
const rgb = (hex: string) => [1, 3, 5].map(at => (parseInt(hex.slice(at, at + 2), 16) / 255).toFixed(3)).join(' ')

const operators = (page: Page) =>
  page
    .map(piece =>
      'text' in piece
        ? `BT /${piece.bold ? 'F2' : 'F1'} ${piece.size} Tf ${rgb(piece.color ?? INK)} rg ${piece.x.toFixed(2)} ${(PAGE.height - piece.y).toFixed(2)} Td (${escaped(piece.text)}) Tj ET`
        : `${rgb(piece.fill)} rg ${piece.x.toFixed(2)} ${(PAGE.height - piece.y - piece.h).toFixed(2)} ${piece.w.toFixed(2)} ${piece.h} re f`,
    )
    .join('\n')

function picture(page: Page): string {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(PAGE.width * PIXELS)
  canvas.height = Math.round(PAGE.height * PIXELS)
  const paint = canvas.getContext('2d')
  if (!paint) return ''
  paint.fillStyle = '#fff'
  paint.fillRect(0, 0, canvas.width, canvas.height)
  for (const piece of page) {
    if (!('text' in piece)) {
      paint.fillStyle = piece.fill
      paint.fillRect(piece.x * PIXELS, piece.y * PIXELS, piece.w * PIXELS, Math.max(1, piece.h * PIXELS))
      continue
    }
    paint.font = fontOf(piece, DRAWN, PIXELS)
    paint.fillStyle = piece.color ?? INK
    paint.fillText(piece.text, piece.x * PIXELS, piece.y * PIXELS)
  }
  return atob(canvas.toDataURL('image/jpeg', 0.88).split(',')[1] ?? '')
}

export async function asPdf(blocks: Block[], title: string, pageWord: (page: number, of: number) => string): Promise<Blob> {
  const real = isPlain(JSON.stringify(blocks) + title + pageWord(1, 1))
  if (!real)
    await Promise.all([
      document.fonts.load("400 10px 'Anek Bangla Variable'", 'অ'),
      document.fonts.load("700 10px 'Anek Bangla Variable'", 'অ'),
    ])
  const pages = layout(blocks, real ? VECTOR : DRAWN)
  pages.forEach((page, at) => {
    page.push(
      { size: 8, color: SOFT, x: PAGE.side, y: PAGE.height - 34, text: title },
      { size: 8, color: SOFT, x: PAGE.width - PAGE.side - 60, y: PAGE.height - 34, text: pageWord(at + 1, pages.length) },
    )
  })
  const objects: string[] = []
  const add = (body: string) => objects.push(body)
  const stream = (dictionary: string, body: string) => add(`<< ${dictionary} /Length ${body.length} >>\nstream\n${body}\nendstream`)
  add('<< /Type /Catalog /Pages 2 0 R >>')
  add('')
  const fonts = ['Helvetica', 'Helvetica-Bold'].map(name =>
    add(`<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`),
  )
  const kids = pages.map(page => {
    const image = real
      ? 0
      : stream(
          `/Type /XObject /Subtype /Image /Width ${Math.round(PAGE.width * PIXELS)} /Height ${Math.round(PAGE.height * PIXELS)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
          picture(page),
        )
    const content = stream('', real ? operators(page) : `q ${PAGE.width} 0 0 ${PAGE.height} 0 0 cm /Im Do Q`)
    const uses = real ? `/Font << /F1 ${fonts[0]} 0 R /F2 ${fonts[1]} 0 R >>` : `/XObject << /Im ${image} 0 R >>`
    return add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Resources << ${uses} >> /Contents ${content} 0 R >>`,
    )
  })
  objects[1] = `<< /Type /Pages /Kids [${kids.map(kid => `${kid} 0 R`).join(' ')}] /Count ${kids.length} >>`
  const hex = [...`\ufeff${title}`]
    .flatMap(char => char.split(''))
    .map(unit => unit.charCodeAt(0).toString(16).padStart(4, '0'))
    .join('')
  const info = add(`<< /Title <${hex}> >>`)
  let out = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n'
  const offsets = objects.map((body, at) => {
    const start = out.length
    out += `${at + 1} 0 obj\n${body}\nendobj\n`
    return start
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(at => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new Blob([Uint8Array.from(out, char => char.charCodeAt(0) & 0xff)], { type: 'application/pdf' })
}
