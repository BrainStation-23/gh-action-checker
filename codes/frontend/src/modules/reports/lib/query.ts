// The address holds everything that is asked of a report, so a view can be sent as a link.
import type { ReportColumn } from '@/lib/dto'
import type { ReportName, Veil } from '@/lib/enums.generated'

export type Changes = Readonly<Record<string, string | readonly string[] | null>>

const FILTER = /^(q|from|to|is\..+|not\..+|min\..+|max\..+)$/
/** What the server is asked besides the filters. Anything else in the address is the page's own, or not ours. */
const ADDED = ['group', 'split', 'measure'] as const
const ROWS = ['sort', 'page', 'per', 'board', ...ADDED] as const
const FILE = ['sort', 'cols', ...ADDED] as const
/** Every report has these, so they stay when another one is opened. */
const SHARED = ['is.learner', 'is.module', 'not.learner', 'not.module'] as const

const hrefOf = (name: ReportName, query: URLSearchParams) => {
  const text = query.toString()
  return `/reports/${name}${text ? `?${text}` : ''}`
}

/** The same report with these changes. Any change but the page's own starts again from the first page. */
export function changed(name: ReportName, query: URLSearchParams, changes: Changes): string {
  const next = new URLSearchParams(query)
  if (!('page' in changes)) next.delete('page')
  /* a grouped table has columns of its own, so an order by one of them ends with it */
  if ('group' in changes || 'split' in changes) next.delete('sort')
  for (const [key, value] of Object.entries(changes)) {
    next.delete(key)
    for (const one of typeof value === 'string' ? [value] : (value ?? [])) if (one) next.append(key, one)
  }
  return hrefOf(name, next)
}

export function other(name: ReportName, query: URLSearchParams): string {
  const next = new URLSearchParams()
  for (const key of [...SHARED, 'flow']) for (const value of query.getAll(key)) next.append(key, value)
  return hrefOf(name, next)
}

const only = (query: URLSearchParams, keys: readonly string[]) =>
  new URLSearchParams([...query].filter(([key]) => FILTER.test(key) || keys.includes(key)))

/** What is blurred is not looked in, so a name that was typed finds nobody. */
function unseen(asked: URLSearchParams, hidden: readonly Veil[]): URLSearchParams {
  if (asked.get('q')) for (const kind of hidden) asked.append('unseen', kind)
  return asked
}

/* a grouped table is made of the columns that were picked, an open one has them all and hides some */
export const forServer = (query: URLSearchParams, hidden: readonly Veil[]): string =>
  unseen(only(query, query.get('group') ? [...ROWS, 'cols'] : ROWS), hidden).toString()

export function forFile(query: URLSearchParams, lang: string): string {
  const next = only(query, FILE)
  next.set('lang', lang)
  return next.toString()
}

/** The filters of the report on screen go along: each counts in every report that has its column. */
export function forBundle(query: URLSearchParams, names: readonly ReportName[], lang: string): string {
  const next = only(query, [])
  next.set('names', names.join(','))
  next.set('lang', lang)
  return next.toString()
}

export const filtersIn = (query: URLSearchParams): string[] => [...new Set(query.keys())].filter(key => FILTER.test(key))

export function shownColumns(columns: readonly ReportColumn[], query: URLSearchParams): ReportColumn[] {
  const picked = (query.get('cols') ?? '').split(',').filter(Boolean)
  const found = columns.filter(column => picked.includes(column.key))
  return found.length ? found : columns.filter(column => column.shown)
}

/** Ascending, then descending, then back; numbers and times start with the largest. */
export function nextSort(sort: string, column: ReportColumn): string {
  const largest = column.kind !== 'text' && column.kind !== 'choice'
  if (sort === column.key) return `-${column.key}`
  if (sort === `-${column.key}`) return column.key
  return largest ? `-${column.key}` : column.key
}
