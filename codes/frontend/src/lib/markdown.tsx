// Markdown as React elements: headings, paragraphs, lists, tables, quotes, code, links and Mermaid diagrams. Every
// word goes in as text, so a document cannot inject markup.
import { Fragment, type ReactNode } from 'react'
import { CodeBlock } from '@/components/ui/code-block'
import { Diagram } from '@/lib/diagram'
import { Link } from '@/lib/router'
import { Icon } from '@/components/ui/icon'

export type Resolve = (url: string) => string | null
/** The sign before a heading, by its words and how deep it stands. */
export type SignOf = (text: string, depth: number) => string
/** Headings up to here have their sign on a ground of its own. */
const GROUNDED = 2
const INLINE =
  /`([^`]+)`|\*\*(.+?)\*\*|(!?)\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|(?<![\w*])\*(?![\s*])(.+?)\*(?![\w*])|(?<!\w)_(?![\s_])(.+?)_(?!\w)|<br\s*\/?>|<(https?:\/\/[^\s<>]+)>/g
/** Code as it stands, or a comment, or the start of a picture that is itself a link. */
const ASIDE = /(^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\2[`~]*[ \t]*$|`[^`\n]+`)|<!--[\s\S]*?-->|\[!\[([^\]\n]*)\]\([^)\n]*\)\]\(/gm
const FENCE = /^\s*(`{3,}|~{3,})\s*([^\s`]*)[^`]*$/
const HEADING = /^(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/
/** A box that is open, ticked, or holds another letter, such as the S of a step that was skipped. */
const TASK = /^\[([ \w~?!-])\]\s+(.*)$/
/** An item that is one link and nothing else. */
const WAY = /^\[[^\]]+\]\([^)\s]+\)$/
const MANY_WAYS = 4
const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/
/** A picture of the app's own `public` folder, alone on its line; the server adds its size as the title. */
const PICTURE = /^!\[([^\]]*)\]\(codes\/frontend\/public\/([\w-]+\.svg)(?: "(\d+)x(\d+)")?\)$/
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/
const ENTITIES: Readonly<Record<string, string>> = { nbsp: '\u00a0', lt: '<', gt: '>', amp: '&', quot: '"' }
const readable = (text: string) => text.replace(/&(nbsp|lt|gt|amp|quot);/g, (whole, name: string) => ENTITIES[name] ?? whole)
const depthOf = (line: string) => line.length - line.trimStart().length

function inline(text: string, resolve: Resolve): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(INLINE)) {
    out.push(readable(text.slice(last, match.index)))
    const [whole, code, bold, bang, named, given, starred, underlined, bare] = match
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
          {bang && <Icon name="f-image" />}
          {bare ?? inline(label, resolve)}
        </Link>
      ) : (
        <span key={key}>{bare ?? inline(label, resolve)}</span>
      ),
    )
  }
  out.push(readable(text.slice(last)))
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

/* The side a column's rule asks for: `--:` is the end, `:-:` the middle. */
const sideOf = (rule: string) => {
  if (!rule.endsWith(':')) return ''
  return rule.startsWith(':') ? 'mid' : 'end'
}

function Table({ rows, resolve }: { rows: string[]; resolve: Resolve }) {
  const [head = '', rule = '', ...body] = rows
  const sides = cells(rule).map(sideOf)
  const grid = body.map(cells)
  const tight = sides.map((_, column) => grid.every(row => !/\s/.test(row[column] ?? '') && (row[column] ?? '').length <= 14))
  return (
    <div className="md-table" tabIndex={0}>
      <table>
        <thead>
          <tr>
            {cells(head).map((cell, column) => (
              <th key={column} className={sides[column]}>
                {inline(cell, resolve)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((row, index) => (
            <tr key={index}>
              {row.map((cell, column) => (
                <td key={column} className={`${sides[column] ?? ''} ${tight[column] ? 'tight' : ''}`.trim()}>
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
/* A line under an item is nested in it, or goes on with its text. False when it is neither, and the list is over. */
function addLine(item: Item | undefined, line: string, indent: number): boolean {
  const depth = depthOf(line)
  const isBlock = startsBlock(line)
  if (!item || (depth <= indent && isBlock)) return false
  if (depth > indent && (item.children.length || isBlock)) item.children.push(line.slice(Math.min(depth, indent + 2)))
  else item.text += ` ${line.trim()}`
  return true
}
/* An empty line parts the blocks inside an item, and says nothing before the first of them. */
function leaveEmpty(item: Item | undefined) {
  if (item?.children.length) item.children.push('')
}
const isNumbered = (found: RegExpExecArray | null) => /\d/.test(found?.[2] ?? '')
/* The items of a list, and the line after it. */
function itemsOf(lines: string[], start: number, indent: number, ordered: boolean): [Item[], number] {
  const items: Item[] = []
  for (let index = start; index < lines.length; index += 1) {
    const line = lines[index] ?? ''
    const depth = depthOf(line)
    if (!line.trim()) {
      if (!goesOn(lines.slice(index + 1), indent)) return [items, index]
      leaveEmpty(items.at(-1))
      continue
    }
    const match = depth <= indent ? ITEM.exec(line) : null
    if (match) {
      if (depth < indent || isNumbered(match) !== ordered) return [items, index]
      items.push({ text: match[3] ?? '', children: [] })
      continue
    }
    if (!addLine(items.at(-1), line, indent)) return [items, index]
  }
  return [items, lines.length]
}
function Entry({ item, resolve }: { item: Item; resolve: Resolve }) {
  const task = TASK.exec(item.text)
  const inside = blocks(item.children, resolve)
  if (!task)
    return (
      <li>
        {inline(item.text, resolve)}
        {inside}
      </li>
    )
  const [, mark = ' ', words = ''] = task
  const isDone = mark.toLowerCase() === 'x'
  return (
    <li className="task">
      <label data-done={isDone || undefined}>
        {isDone || mark === ' ' ? <input type="checkbox" checked={isDone} disabled /> : <b className="mark-box">{mark}</b>}
        <span>{inline(words, resolve)}</span>
      </label>
      {inside}
    </li>
  )
}
/* A list and everything nested in it, and the next line to read. */
function list(lines: string[], start: number, resolve: Resolve): [ReactNode, number] {
  const first = ITEM.exec(lines[start] ?? '')
  const indent = first?.[1]?.length ?? 0
  const ordered = isNumbered(first)
  const [items, end] = itemsOf(lines, start, indent, ordered)
  const rows = items.map((item, place) => <Entry key={place} item={item} resolve={resolve} />)
  const isWays = items.length >= MANY_WAYS && items.every(item => !item.children.length && WAY.test(item.text.trim()))
  const className = isWays ? 'ways' : undefined
  /* steps with something between them are lists of their own, and each goes on from the number it is written with */
  const from = Number.parseInt(first?.[2] ?? '', 10)
  const node = ordered ? (
    <ol className={className} start={from === 1 ? undefined : from}>
      {rows}
    </ol>
  ) : (
    <ul className={className}>{rows}</ul>
  )
  return [node, Math.max(end, start + 1)]
}
const startsBlock = (line: string) => FENCE.test(line) || HEADING.test(line) || ITEM.test(line) || RULE.test(line) || /^\s*[>|]/.test(line)
const endOf = (lines: string[], start: number, test: (line: string) => boolean) => {
  let end = start + 1
  while (end < lines.length && test(lines[end] ?? '')) end += 1
  return end
}

/* Code between two fences: it stands as far in as its fence does, and so much is not a part of it. */
function fenced(lines: string[], start: number, [line, marks = '', lang = '']: RegExpExecArray): [ReactNode, number] {
  const close = new RegExp(`^\\s*${marks}[\`~]*\\s*$`)
  const stop = endOf(lines, start, later => !close.test(later))
  const code = lines
    .slice(start + 1, stop)
    .map(inner => inner.slice(Math.min(depthOf(inner), depthOf(line))))
    .join('\n')
  return [lang === 'mermaid' ? <Diagram code={code} /> : <CodeBlock code={code} lang={lang} />, stop + 1]
}

interface HeadingProps {
  text: string
  depth: number
  id: string
  resolve: Resolve
  signOf: SignOf | undefined
}
function Heading({ text, depth, id, resolve, signOf }: HeadingProps) {
  const Tag = `h${depth}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  if (!signOf) return <Tag id={id}>{inline(text, resolve)}</Tag>
  const sign = <Icon name={signOf(plain(text), depth)} />
  return (
    <Tag id={id} className="titled">
      {depth > GROUNDED ? sign : <span className="well">{sign}</span>}
      <span>{inline(text, resolve)}</span>
    </Tag>
  )
}

function blocks(lines: string[], resolve: Resolve, used = new Map<string, number>(), signOf?: SignOf): ReactNode[] {
  const out: ReactNode[] = []
  const one = (index: number): [ReactNode, number] => {
    const line = lines[index] ?? ''
    const fence = FENCE.exec(line)
    if (fence) return fenced(lines, index, fence)
    const heading = HEADING.exec(line)
    if (heading) {
      const [, marks = '#', text = ''] = heading
      return [<Heading text={text} depth={marks.length} id={slugOf(text, used)} resolve={resolve} signOf={signOf} />, index + 1]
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
      return [<Table rows={lines.slice(index, end)} resolve={resolve} />, end]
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

/* Outside code, what the writer hid in a comment stays hidden, and a picture that is a link becomes its words. */
const shownOf = (text: string) =>
  text.replace(ASIDE, (_whole, code: string | undefined, _marks, alt: string | undefined) => code ?? (alt === undefined ? '' : `[${alt}](`))

export function Markdown({ text, resolve, signOf }: { text: string; resolve: Resolve; signOf?: SignOf }) {
  return <div className="md">{blocks(shownOf(text.replace(/\r\n?/g, '\n')).split('\n'), resolve, undefined, signOf)}</div>
}
/** Resolves a relative link of a file at `base` to a path of its repo. */
export function pathFrom(base: string, url: string): string {
  const parts = url.startsWith('/') ? [] : base.split('/').slice(0, -1)
  for (const part of (url.split('#')[0] ?? '').split('/'))
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  return parts.join('/')
}
