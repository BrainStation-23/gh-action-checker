// Markdown as React elements: headings, paragraphs, lists, tables, quotes, code, links and Mermaid diagrams. Every
// word goes in as text, so a document cannot inject markup.
import { Fragment, type ReactNode } from 'react'
import { CopyButton } from '@/components/ui/button'
import { Diagram } from '@/lib/diagram'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Icon } from '@/components/ui/icon'

export type Resolve = (url: string) => string | null
const INLINE =
  /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|(?<![\w*])\*(?![\s*])(.+?)\*(?![\w*])|(?<!\w)_(?![\s_])(.+?)_(?!\w)|<br\s*\/?>|<(https?:\/\/[^\s<>]+)>/g
const FENCE = /^\s*(`{3,})\s*([\w-]*)\s*$/
const HEADING = /^(#{1,4})\s+(.+?)\s*#*$/
const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/
/** A picture of the app's own `public` folder, alone on its line; the server adds its size as the title. */
const PICTURE = /^!\[([^\]]*)\]\(codes\/frontend\/public\/([\w-]+\.svg)(?: "(\d+)x(\d+)")?\)$/
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/
const TABLE_RULE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/
const depthOf = (line: string) => line.length - line.trimStart().length

function inline(text: string, resolve: Resolve): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(INLINE)) {
    out.push(text.slice(last, match.index))
    const [whole, code, bold, named, given, starred, underlined, bare] = match
    const [label, url] = [named ?? bare, given ?? bare]
    const key = match.index
    last = key + whole.length
    const leaning = starred ?? underlined
    if (code !== undefined) {
      out.push(<code key={key}>{code}</code>)
      continue
    }
    if (bold !== undefined) {
      out.push(<strong key={key}>{inline(bold, resolve)}</strong>)
      continue
    }
    if (leaning !== undefined) {
      out.push(<em key={key}>{inline(leaning, resolve)}</em>)
      continue
    }
    if (label === undefined || url === undefined) {
      out.push(<br key={key} />)
      continue
    }
    const href = resolve(url)
    out.push(
      href ? (
        <Link key={key} href={href}>
          {bare ?? inline(label, resolve)}
        </Link>
      ) : (
        <span key={key}>{label}</span>
      ),
    )
  }
  out.push(text.slice(last))
  return out
}

const plain = (text: string) =>
  text
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*|__|[*_]/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
/* The id a code host gives a heading, so links like #2-permitted-stack-names keep working. */
function slugOf(text: string, used: Map<string, number>): string {
  const base = plain(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-')
  const count = used.get(base) ?? 0
  used.set(base, count + 1)
  return count ? `${base}-${count}` : base
}
const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map(cell => cell.trim().replace(/\\\|/g, '|'))

function Table({ rows, resolve }: { rows: string[]; resolve: Resolve }) {
  const [head = '', ...body] = rows
  const grid = body.map(cells)
  const tight = (column: number) => grid.every(row => !/\s/.test(row[column] ?? '') && (row[column] ?? '').length <= 14)
  return (
    <div className="md-table" tabIndex={0}>
      <table>
        <thead>
          <tr>
            {cells(head).map((cell, column) => (
              <th key={column}>{inline(cell, resolve)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((row, index) => (
            <tr key={index}>
              {row.map((cell, column) => (
                <td key={column} className={tight(column) ? 'tight' : ''}>
                  {inline(cell, resolve)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
const CODE_ICON: Readonly<Record<string, string>> = {
  bash: 'b-bash',
  sh: 'b-bash',
  json: 'b-json',
  yaml: 'b-yaml',
  yml: 'b-yaml',
  ts: 'b-ts',
  tsx: 'b-ts',
  js: 'b-js',
  html: 'b-html',
  css: 'b-css',
  md: 'b-md',
  python: '/logos/python.svg',
  dockerfile: 'it-docker',
}
function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const { translate } = useWords()
  return (
    <figure className="md-code">
      <figcaption>
        <Icon name={CODE_ICON[lang] ?? 'code'} />
        {lang || 'text'}
        <CopyButton text={code} label={translate('copy.code')} />
      </figcaption>
      <pre tabIndex={0}>
        <code>{code}</code>
      </pre>
    </figure>
  )
}

/* Whether a list goes on after an empty line. */
const goesOn = (rest: string[], indent: number) => {
  const next = rest.find(line => line.trim())
  if (!next || depthOf(next) < indent) return false
  return depthOf(next) > indent || ITEM.test(next)
}
interface Item {
  text: string
  children: string[]
}
/* A line under an item is nested in it, or goes on with its text. */
function addLine(item: Item, line: string, indent: number, isBlock: boolean) {
  const depth = depthOf(line)
  if (depth > indent && (item.children.length || isBlock)) item.children.push(line.slice(Math.min(depth, indent + 2)))
  else item.text += ` ${line.trim()}`
}
/* The items of a list, and the line after it. */
function itemsOf(lines: string[], start: number, indent: number, ordered: boolean): [Item[], number] {
  const items: Item[] = []
  for (let index = start; index < lines.length; index += 1) {
    const line = lines[index] ?? ''
    const depth = depthOf(line)
    if (!line.trim()) {
      if (goesOn(lines.slice(index + 1), indent)) continue
      return [items, index]
    }
    const match = ITEM.exec(line)
    if (match && depth <= indent) {
      if (depth < indent || /\d/.test(match[2] ?? '') !== ordered) return [items, index]
      items.push({ text: match[3] ?? '', children: [] })
      continue
    }
    const item = items[items.length - 1]
    const isBlock = startsBlock(line)
    if (!item || (depth <= indent && isBlock)) return [items, index]
    addLine(item, line, indent, isBlock)
  }
  return [items, lines.length]
}
/* A list and everything nested in it, and the next line to read. */
function list(lines: string[], start: number, resolve: Resolve): [ReactNode, number] {
  const first = ITEM.exec(lines[start] ?? '')
  const indent = first?.[1]?.length ?? 0
  const ordered = /\d/.test(first?.[2] ?? '')
  const [items, end] = itemsOf(lines, start, indent, ordered)
  const rows = items.map((item, place) => (
    <li key={place}>
      {inline(item.text, resolve)}
      {blocks(item.children, resolve)}
    </li>
  ))
  return [ordered ? <ol>{rows}</ol> : <ul>{rows}</ul>, Math.max(end, start + 1)]
}
const startsBlock = (line: string) => FENCE.test(line) || HEADING.test(line) || ITEM.test(line) || RULE.test(line) || /^\s*[>|]/.test(line)
const endOf = (lines: string[], start: number, test: (line: string) => boolean) => {
  const end = lines.findIndex((line, index) => index > start && !test(line))
  return end < 0 ? lines.length : end
}

function blocks(lines: string[], resolve: Resolve, used = new Map<string, number>()): ReactNode[] {
  const out: ReactNode[] = []
  const one = (index: number): [ReactNode, number] => {
    const line = lines[index] ?? ''
    const fence = FENCE.exec(line)
    if (fence) {
      const close = new RegExp(`^\\s*${fence[1] ?? ''}\`*\\s*$`)
      const stop = endOf(lines, index, later => !close.test(later))
      const code = lines.slice(index + 1, stop).join('\n')
      return [fence[2] === 'mermaid' ? <Diagram code={code} /> : <CodeBlock code={code} lang={fence[2] ?? ''} />, stop + 1]
    }
    const heading = HEADING.exec(line)
    if (heading) {
      const Tag = `h${heading[1]?.length ?? 1}` as 'h1' | 'h2' | 'h3' | 'h4'
      return [<Tag id={slugOf(heading[2] ?? '', used)}>{inline(heading[2] ?? '', resolve)}</Tag>, index + 1]
    }
    const picture = PICTURE.exec(line)
    if (picture)
      return [
        <div className="picture" tabIndex={0}>
          <img src={`/${picture[2] ?? ''}`} alt={picture[1] ?? ''} width={picture[3]} height={picture[4]} loading="lazy" />
        </div>,
        index + 1,
      ]
    if (RULE.test(line)) return [<hr />, index + 1]
    if (/^\s*\|/.test(line) && TABLE_RULE.test(lines[index + 1] ?? '')) {
      const end = endOf(lines, index + 1, later => /^\s*\|/.test(later))
      return [<Table rows={[line, ...lines.slice(index + 2, end)]} resolve={resolve} />, end]
    }
    if (/^\s*>/.test(line)) {
      const end = endOf(lines, index, later => /^\s*>/.test(later))
      return [
        <blockquote>
          {blocks(
            lines.slice(index, end).map(quoted => quoted.replace(/^\s*>\s?/, '')),
            resolve,
            used,
          )}
        </blockquote>,
        end,
      ]
    }
    if (ITEM.test(line)) return list(lines, index, resolve)
    const end = endOf(lines, index, later => Boolean(later.trim()) && !startsBlock(later))
    return [
      <p>
        {inline(
          lines
            .slice(index, end)
            .map(part => part.trim())
            .join(' '),
          resolve,
        )}
      </p>,
      end,
    ]
  }
  for (let index = 0; index < lines.length;) {
    if (!lines[index]?.trim()) {
      index += 1
      continue
    }
    const [node, next] = one(index)
    out.push(<Fragment key={index}>{node}</Fragment>)
    index = next
  }
  return out
}

export function Markdown({ text, resolve }: { text: string; resolve: Resolve }) {
  return <div className="md">{blocks(text.replace(/\r\n?/g, '\n').split('\n'), resolve)}</div>
}
/** Resolves a relative link of a file at `base` to a path of its repo. */
export function pathFrom(base: string, url: string): string {
  const parts = url.startsWith('/') ? [] : base.split('/').slice(0, -1)
  for (const part of (url.split('#')[0] ?? '').split('/'))
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  return parts.join('/')
}
