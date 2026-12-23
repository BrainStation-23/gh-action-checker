// What the results page shows, read from the address so a filtered view can be shared. Bands and levels go in by
// place, not by title: titles change with the language.
import { go, useRoute, withQuery } from '@/lib/router'
import {
  BAND_ICON,
  bandsOf,
  bucketOf,
  itemIcon,
  levelsOf,
  lostOf,
  markOf,
  projectShort,
  projectTitle,
  statusWord,
  toneOf,
} from '@/lib/results'
import { projectIcon } from '@/lib/signs'
import { builtKeys, techLook } from '@/lib/tech'
import type { Bounds, Step } from '@/lib/range'
import { fits, stackOptions, toolOptions, usesOf } from '@/lib/uses'
import type { Learner, Module, Site } from '@/lib/dto'
import type { Words } from '@/lib/words'
import type { Option } from '@/components/ui/select'
import { MISSING, type Missing } from '@/lib/joined'

export const FACETS = ['level', 'stack', 'uses', 'project', 'band', 'needs'] as const
export type Facet = (typeof FACETS)[number]
/** Typed, or picked in a list that stays open: rows on their way would be drawn over it. */
const AT_ONCE = ['q', 'open', 'marks', ...FACETS]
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
  /** the marks to show, in per cent */
  marks: Bounds
  /** what a module somebody did not hand in counts for, with all modules together */
  missing: Missing
  set: (changes: Changes, push?: boolean) => void
}

const numberIn = (text = '') => (text && Number.isFinite(Number(text)) ? Number(text) : null)
/** In the address as `40-85`; an open end is left out. */
function marksIn(text: string): Bounds {
  const [low, high] = text.split('-')
  return { low: numberIn(low), high: numberIn(high) }
}
export const marksAs = ({ low, high }: Bounds) => (low === null && high === null ? null : `${low ?? ''}-${high ?? ''}`)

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
      uses: listOf(query, 'uses'),
      project: listOf(query, 'project'),
      band: listOf(query, 'band'),
      needs: listOf(query, 'needs'),
    },
    mark: get('mark'),
    bucket: get('bucket'),
    marks: marksIn(get('marks')),
    missing: MISSING.find(one => one === get('missing')) ?? 'out',
    set: (changes, push = false) => {
      go(withQuery('/results', query, changes), { replace: !push, keepScroll: true, glide: !AT_ONCE.some(name => name in changes) })
    },
  }
}
export const CLEAR = {
  q: null,
  show: null,
  level: null,
  stack: null,
  uses: null,
  project: null,
  band: null,
  needs: null,
  mark: null,
  bucket: null,
  marks: null,
} satisfies Changes

/** The values a learner has for a filter. */
function valuesOf(module: Module, learner: Learner, facet: Facet): string[] {
  switch (facet) {
    case 'level':
      return [String(levelsOf(module).indexOf(learner.level))]
    case 'stack':
      return builtKeys(learner)
    case 'uses':
      return usesOf(learner)
    case 'project':
      return [learner.project]
    case 'band':
      return [String(bandsOf(module).findIndex(band => band.title === learner.band))]
    case 'needs':
      return module.scoring.items
        .filter(item => {
          const mark = markOf(module, learner, item.key)
          return mark.status !== 'na' && mark.status !== 'pass' && lostOf(mark) >= 0.05
        })
        .map(item => item.key)
  }
}

export function facetOptions(module: Module, facet: Facet, words: Words): Option[] {
  const { site } = words
  const levels = levelsOf(module)
  const all: Record<Facet, () => Option[]> = {
    level: () => levels.map((level, at) => ({ value: String(at), label: level, icon: `level-${Math.min(3, at + 1)}` })),
    stack: () => stackOptions(words, module.learners),
    uses: () => toolOptions(words, module.learners, module.tools ?? []),
    project: () => Object.keys(module.projects).map((key, at) => ({ value: key, label: projectShort(module, key), icon: projectIcon(at) })),
    band: () =>
      bandsOf(module).map((band, at) => ({
        value: String(at),
        label: band.title,
        icon: BAND_ICON[band.tone ?? 'grey'],
        tone: toneOf(band.tone),
      })),
    needs: () => module.scoring.items.map(item => ({ value: item.key, label: item.title, icon: itemIcon(site, item.key) })),
  }
  return all[facet]()
    .map(option => ({
      ...option,
      count: module.learners.filter(learner => valuesOf(module, learner, facet).includes(option.value)).length,
    }))
    .filter(option => option.count)
}

/** What typing finds a learner by. */
function textOf(module: Module, learner: Learner, site: Site): string {
  const built = builtKeys(learner).flatMap(key => [techLook(site, key).name, techLook(site, key).also])
  return [learner.name, learner.repo, projectTitle(module, learner.project), learner.band, learner.level, ...built].join(' ').toLowerCase()
}
export function matches(module: Module, learner: Learner, find: string, site: Site): boolean {
  const text = textOf(module, learner, site)
  return find
    .toLowerCase()
    .split(/\s+/)
    .every(word => text.includes(word))
}

function isShown(module: Module, learner: Learner, view: View, words: Words): boolean {
  const [item = '', status = ''] = view.mark.split(':')
  return (
    matches(module, learner, view.find, words.site) &&
    (view.show === 'all' || (view.show === 'yes') === learner.passed) &&
    FACETS.every(facet => fits(valuesOf(module, learner, facet), view.facets[facet])) &&
    (!view.mark || markOf(module, learner, item).status === status) &&
    (!view.bucket || bucketOf(words.site, learner) === Number(view.bucket)) &&
    learner.percent >= (view.marks.low ?? 0) &&
    learner.percent <= (view.marks.high ?? 100)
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

/** The learners by their marks, five per cent to a step. */
const STEP = 5
export function markSteps({ learners }: Module): Step[] {
  const stepOf = (learner: Learner) => Math.min(100 / STEP - 1, Math.floor(learner.percent / STEP))
  const places = learners.map(stepOf)
  return Array.from({ length: 100 / STEP }, (_, at) => [at * STEP, (at + 1) * STEP, places.filter(place => place === at).length])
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
