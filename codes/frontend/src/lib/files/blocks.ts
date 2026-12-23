// A document as a list of blocks, and its text and Markdown files. The question paper and the reports share it.
export type Shade = 'good' | 'part' | 'bad' | 'none'
/** The column whose values say good or bad, and what each row says. Only a drawn file shows it. */
export interface Tint {
  column: number
  shades: Shade[]
}
/** The column with a bar under its number, and how full the bar of each row is, from 0 to 1. */
export interface Bar {
  column: number
  shares: number[]
}
export type Block =
  | { kind: 'title' | 'meta' | 'h1' | 'h2' | 'h3' | 'p' | 'code'; text: string }
  | { kind: 'item'; label: string; text: string; note?: string }
  | { kind: 'table'; head: string[]; rows: string[][]; widths?: number[]; tint?: Tint; bar?: Bar }
  | { kind: 'split' | 'rule' }

const WIDTH = 78

function wrap(text: string, width: number): string[] {
  const lines: string[] = []
  for (const part of text.split('\n')) {
    let line = ''
    for (const word of part.split(/\s+/).filter(Boolean)) {
      if (line && line.length + 1 + word.length > width) {
        lines.push(line)
        line = word
      } else line = line ? `${line} ${word}` : word
    }
    lines.push(line)
  }
  return lines
}
const rowText = (head: string[], row: string[]) =>
  `${row[0] ?? ''}: ${row
    .slice(1)
    .map((cell, at) => `${head[at + 1] ?? ''}: ${cell}`)
    .join(' · ')}`
const hang = (text: string, first: string, rest: string) =>
  wrap(text, WIDTH - first.length).map((line, at) => `${at ? rest : first}${line}`)

function textLines(block: Block): string[] {
  switch (block.kind) {
    case 'split':
      return ['', '='.repeat(WIDTH)]
    case 'rule':
      return ['-'.repeat(WIDTH)]
    case 'title':
      return [block.text.toUpperCase(), '='.repeat(Math.min(WIDTH, block.text.length))]
    case 'h1':
      return ['', block.text.toUpperCase()]
    case 'h2':
      return [block.text]
    case 'h3':
      return ['', `${block.text}:`]
    case 'meta':
      return wrap(block.text, WIDTH)
    case 'p':
      return [...wrap(block.text, WIDTH), '']
    case 'code':
      return ['', ...block.text.split('\n').map(line => `    ${line}`.trimEnd()), '']
    case 'table':
      return [...block.rows.flatMap(row => hang(rowText(block.head, row), '    - ', '      ')), '']
    case 'item': {
      const label = `${block.label} `
      const pad = ' '.repeat(label.length)
      return [...hang(block.text, label, pad), ...(block.note ? hang(block.note, pad, pad) : [])]
    }
  }
}

const plain = (text: string) => text.replace(/([\\`*_[\]<>|])/g, '\\$1')
function markdownLines(block: Block): string[] {
  switch (block.kind) {
    case 'split':
    case 'rule':
      return ['', '---', '']
    case 'title':
      return [`# ${plain(block.text)}`, '']
    case 'h1':
      return ['', `## ${plain(block.text)}`, '']
    case 'h2':
      return [`### ${plain(block.text)}`, '']
    case 'h3':
      return ['', `#### ${plain(block.text)}`, '']
    case 'meta':
      return [`${plain(block.text)}  `]
    case 'p':
      return [plain(block.text), '']
    case 'code':
      return ['', '~~~~markdown', ...block.text.split('\n'), '~~~~', '']
    case 'table': {
      const cells = (row: string[]) => `| ${row.map(plain).join(' | ')} |`
      return ['', cells(block.head), `|${block.head.map(() => '---').join('|')}|`, ...block.rows.map(cells), '']
    }
    case 'item':
      return [`${block.label} ${plain(block.text)}`, ...(block.note ? [`${' '.repeat(block.label.length + 1)}*${plain(block.note)}*`] : [])]
  }
}
const joined = (lines: string[]) =>
  `${lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()}\n`
export const asText = (blocks: Block[]) => joined(blocks.flatMap(textLines))
export const asMarkdown = (blocks: Block[]) => joined(blocks.flatMap(markdownLines))
