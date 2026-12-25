// Filters a reader keeps under a name, page by page. They stay in this browser; the server never hears of them.
import { recall, remember } from '@/lib/dom'
import { withQuery } from '@/lib/router'
import { storeOf } from '@/lib/store'

export interface Kept {
  name: string
  /** the query of the page as it was, without the page of its rows */
  query: string
}
const KEY = 'gac-filters'
/** So many fit in a menu that is read at a glance. */
export const MOST = 12
export const LONGEST = 40
type Shelf = Readonly<Record<string, readonly Kept[]>>

const isKept = (one: unknown): one is Kept =>
  typeof one === 'object' && one !== null && 'name' in one && 'query' in one && typeof one.name === 'string' && typeof one.query === 'string'
/** What a browser holds may be of an older build, or cut short: only what makes sense is taken. */
export function shelfIn(text: string): Shelf {
  try {
    const found: unknown = JSON.parse(text || '{}')
    if (typeof found !== 'object' || found === null) return {}
    return Object.fromEntries(Object.entries(found).map(([page, list]) => [page, Array.isArray(list) ? list.filter(isKept).slice(0, MOST) : []]))
  } catch {
    return {}
  }
}
const shelf = storeOf<Shelf>(shelfIn(recall(KEY)))
/* another tab of the site keeps its filters in the same place */
window.addEventListener('storage', ({ key }) => {
  if (key === KEY) shelf.write(shelfIn(recall(KEY)))
})
function put(page: string, list: readonly Kept[]): void {
  const next = { ...shelf.read(), [page]: list }
  remember(KEY, JSON.stringify(next))
  shelf.write(next)
}

/** The pages whose filters can be kept. A report's columns are its own, so each report has a shelf of its own. */
const PAGES: readonly string[] = ['results', 'activity', 'runs', 'growth', 'reports']
export function pageIn(path: string): string {
  const [, page = '', id = ''] = path.split('/')
  if (!PAGES.includes(page)) return ''
  return page === 'reports' ? `${page}/${id || 'learners'}` : page
}
/** The same filters give the same text, in whatever order they were chosen. */
export function plainQuery(query: URLSearchParams): string {
  const plain = new URLSearchParams([...query].filter(([name, value]) => name !== 'page' && value))
  plain.sort()
  return plain.toString()
}
/** How many filters a kept one holds. The module is where one is, and no filter. */
export const countIn = (query: string): number => [...new URLSearchParams(query).keys()].filter(name => name !== 'module').length

const NONE: readonly Kept[] = []
export const useKept = (page: string): readonly Kept[] => shelf.useValue()[page] ?? NONE
/** A name that is there already gets the new filters. */
export function keepAs(page: string, name: string, query: string): boolean {
  const list = shelf.read()[page] ?? NONE
  const others = list.filter(one => one.name !== name)
  if (others.length >= MOST) return false
  put(page, [...others, { name, query }])
  return true
}
/** Takes one away; the answer puts it back where it was. */
export function removeKept(page: string, name: string): () => void {
  const before = shelf.read()[page] ?? NONE
  const place = before.findIndex(one => one.name === name)
  put(page, before.filter(one => one.name !== name))
  return () => {
    const now = shelf.read()[page] ?? NONE
    const one = before[place]
    if (one && !now.some(({ name: other }) => other === name)) put(page, now.toSpliced(place, 0, one))
  }
}
export const linkOf = (path: string, { query }: Kept): string => withQuery(path, new URLSearchParams(query), {})
