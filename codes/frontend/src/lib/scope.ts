// What a reader has chosen goes with them: the module to every page that shows one, and what the lists of repos are
// narrowed by from one list to the next.
import { useCallback, useEffect } from 'react'
import { EVERY } from '@/lib/joined'
import { moduleKeyOf } from '@/lib/results'
import { useRoute, withQuery, type Route } from '@/lib/router'
import { CHECKER } from '@/lib/runs'
import { storeOf } from '@/lib/store'
import { ANY_WORK, WORK } from '@/lib/uses'

/** The pages that list repos: they share their filters. */
const LISTS: readonly string[] = ['results', 'activity', 'runs']
const ONE_MODULE: readonly string[] = ['', 'growth', 'guide', 'paper']
/** Between the module and the name in a learner's id. */
const JOINT = '--'

/** The module an address is about. Nothing where it names none, or several. */
function moduleIn(page: string, id: string, query: URLSearchParams): string {
  const whose = page === 'learner' || page === 'runs' ? id : (query.get('learner') ?? '')
  if (whose.includes(JOINT)) return moduleKeyOf(whose)
  const named = (query.get('module') ?? query.get('is.module') ?? '').split(',').filter(key => key && key !== CHECKER)
  return named.length === 1 ? (named[0] ?? '') : ''
}

/** What goes along from a page, written as an address holds it. A page that is no list leaves the filters as they were. */
function chosenAt({ path, query }: Route, before: string): string {
  const [, page = '', id = ''] = path.split('/')
  const kept = new URLSearchParams(before)
  const module = moduleIn(page, id, query) || (kept.get('module') ?? '')
  const isSame = !kept.has('module') || kept.get('module') === module
  const from = LISTS.includes(page) && !id ? query : isSame ? kept : new URLSearchParams()
  const next = new URLSearchParams()
  if (module) next.set('module', module)
  for (const kind of WORK) {
    const asked = from.get(kind)
    if (asked) next.set(kind, asked)
  }
  return next.toString()
}

function wayTo(href: string, chosen: string): string {
  const page = href.split('/')[1] ?? ''
  const kept = new URLSearchParams(chosen)
  /* only the results can show all modules as one */
  const module = kept.get('module') === EVERY && page !== 'results' ? null : kept.get('module')
  if (LISTS.includes(page)) return withQuery(href, kept, { module })
  if (page === 'reports') return withQuery(href, new URLSearchParams(), { 'is.module': module })
  return ONE_MODULE.includes(page) ? withQuery(href, kept, { ...ANY_WORK, module }) : href
}

const last = storeOf('')
/** The address of a page of the site, with what the reader has chosen so far. */
export function useWayTo(): (href: string) => string {
  const route = useRoute()
  const chosen = chosenAt(route, last.useValue())
  return useCallback((href: string) => wayTo(href, chosen), [chosen])
}
/** Holds on to what each page has chosen. Once, for the whole site. */
export function useKeptScope(): void {
  const route = useRoute()
  useEffect(() => {
    last.write(chosenAt(route, last.read()))
  }, [route])
}
/** The page on screen with only this project or branch in its lists. */
export function useOnlyWith(): (filter: Record<string, string>) => string {
  const { path, query } = useRoute()
  return useCallback(filter => withQuery(path, query, filter), [path, query])
}
