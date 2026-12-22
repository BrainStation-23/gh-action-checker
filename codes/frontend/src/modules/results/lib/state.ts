// What the results page shows, read from the address so a filtered view can be shared. Bands and levels go in by
// place, not by title: titles change with the language.
import { go, useRoute, withQuery } from '@/lib/router'
import { bandsOf, bucketOf, itemIcon, levelsOf, lostOf, markOf, projectShort, stackName, statusWord } from '@/lib/results'
import type { Learner, Module } from '@/lib/dto'
import type { Words } from '@/lib/words'
import type { Option } from '@/components/ui/select'

export const FACETS = ['level', 'stack', 'project', 'band', 'needs'] as const
export type Facet = (typeof FACETS)[number]
type Changes = Record<string, string | null>
export interface View {
  query: URLSearchParams
  find: string
  show: string
  sort: string
  group: boolean
  open: string
  facets: Record<Facet, string[]>
  mark: string
  bucket: string
  set: (changes: Changes, push?: boolean) => void
}

const listOf = (query: URLSearchParams, name: string) => (query.get(name) ?? '').split(',').filter(Boolean)
export function useView(): View {
  const { query } = useRoute()
  const get = (name: string) => query.get(name) ?? ''
  return {
    query,
    find: get('q'),
    show: get('show') || 'all',
    sort: get('sort') || 'result',
    group: query.has('group'),
    open: get('open'),
    facets: {
      level: listOf(query, 'level'),
      stack: listOf(query, 'stack'),
      project: listOf(query, 'project'),
      band: listOf(query, 'band'),
      needs: listOf(query, 'needs'),
    },
    mark: get('mark'),
    bucket: get('bucket'),
    set: (changes, push = false) => {
      go(withQuery('/', query, changes), { replace: !push, keepScroll: true })
    },
  }
}
export const CLEAR: Changes = {
  q: null,
  show: null,
  level: null,
  stack: null,
  project: null,
  band: null,
  needs: null,
  mark: null,
  bucket: null,
}

/** The values a learner has for a filter. */
function valuesOf(module: Module, learner: Learner, facet: Facet): string[] {
  switch (facet) {
    case 'level':
      return [String(levelsOf(module).indexOf(learner.level))]
    case 'stack':
      return [...new Set(learner.stacks.map(part => part.stack))]
    case 'project':
      return [learner.project]
    case 'band':
      return [String(bandsOf(module).findIndex(band => band.title === learner.band))]
    case 'needs':
      return module.scoring.items
        .filter(item => {
          const mark = markOf(module, learner, item.key)
          return mark.status !== 'na' && lostOf(mark) >= 0.05
        })
        .map(item => item.key)
  }
}

export function facetOptions(module: Module, facet: Facet, { site }: Words): Option[] {
  const levels = levelsOf(module)
  const all: Record<Facet, () => Option[]> = {
    level: () => levels.map((level, at) => ({ value: String(at), label: level, icon: `level-${Math.min(3, at + 1)}` })),
    stack: () =>
      [...new Set(module.learners.flatMap(learner => valuesOf(module, learner, 'stack')))]
        .map(key => ({ value: key, label: stackName(site, key), image: `/stacks/${key}.svg` }))
        .sort((one, two) => one.label.localeCompare(two.label)),
    project: () => Object.keys(module.projects).map(key => ({ value: key, label: projectShort(module, key), icon: 'folder' })),
    band: () => bandsOf(module).map((band, at) => ({ value: String(at), label: band.title, icon: 'medal' })),
    needs: () => module.scoring.items.map(item => ({ value: item.key, label: item.short ?? item.title, icon: itemIcon(site, item.key) })),
  }
  return all[facet]()
    .map(option => ({
      ...option,
      count: module.learners.filter(learner => valuesOf(module, learner, facet).includes(option.value)).length,
    }))
    .filter(option => option.count)
}

export const textOf = (learner: Learner) =>
  [learner.name, learner.repo, learner.project, ...learner.stacks.map(part => part.stack)].join(' ').toLowerCase()
export const matches = (learner: Learner, find: string) =>
  find
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every(word => textOf(learner).includes(word))

function isShown(module: Module, learner: Learner, view: View, words: Words): boolean {
  const [item = '', status = ''] = view.mark.split(':')
  return (
    matches(learner, view.find) &&
    (view.show === 'all' || (view.show === 'yes') === learner.passed) &&
    FACETS.every(
      facet => !view.facets[facet].length || valuesOf(module, learner, facet).some(value => view.facets[facet].includes(value)),
    ) &&
    (!view.mark || markOf(module, learner, item).status === status) &&
    (!view.bucket || bucketOf(words.site, learner) === Number(view.bucket))
  )
}

export function visible(module: Module, view: View, words: Words): Learner[] {
  const levels = levelsOf(module)
  const byMarks = (one: Learner, two: Learner) => two.percent - one.percent || one.name.localeCompare(two.name)
  const sorts: Record<string, (one: Learner, two: Learner) => number> = {
    result: (one, two) => Number(two.passed) - Number(one.passed) || byMarks(one, two),
    score: byMarks,
    name: (one, two) => one.name.localeCompare(two.name),
  }
  const byItem = (one: Learner, two: Learner) =>
    markOf(module, two, view.sort).earned - markOf(module, one, view.sort).earned || byMarks(one, two)
  const sort = sorts[view.sort] ?? byItem
  return module.learners
    .filter(learner => isShown(module, learner, view, words))
    .sort((one, two) => (view.group ? levels.indexOf(one.level) - levels.indexOf(two.level) : 0) || sort(one, two))
}

/** The filter a chart set, in words. */
export function chartFilter(module: Module, view: View, words: Words): string {
  const [key, status] = view.mark.split(':')
  const item = module.scoring.items.find(one => one.key === key)
  if (item && status) return `${item.title}: ${statusWord(module, status as keyof Module['scoring']['statuses'])}`
  return view.bucket ? `${words.t('marks')} ${spreadLabel(words, Number(view.bucket))}` : ''
}
export function spreadLabel({ site, digits }: Words, at: number): string {
  const [from = 0, next] = [site.spread[at], site.spread[at + 1]]
  return `${digits(from)}–${digits(next === undefined ? 100 : next - 1)}%`
}
