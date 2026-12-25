// What the results page shows, read from the address so a filtered view can be shared. Bands and levels go in by
// place, not by title: titles change with the language.
import { numberIn } from '@/lib/numbers'
import { go, queryNow, useRoute, withQuery } from '@/lib/router'
import { bandsOf, itemIcon, levelsOf, lostOf, markOf, projectName, statusWord, toneOf } from '@/lib/results'
import { bandIcon } from '@/lib/signs'
import { builtKeys, techLook } from '@/lib/tech'
import { hasAll } from '@/lib/has-all'
import type { Bounds, Step } from '@/lib/range'
import { ANY_WORK, countedIn, fits, WORK, workChoices, workValues } from '@/lib/uses'
import type { Learner, Module } from '@/lib/dto'
import { searchable, useHiddenKinds } from '@/lib/veil'
import type { Words } from '@/lib/words'
import type { Option } from '@/components/ui/option'
import { MISSING, STATUS, type Missing, type Veil } from '@/lib/enums.generated'
import { isJoined } from '@/lib/joined'

export const FACETS = [...WORK, 'level', 'band', 'needs', 'mark'] as const
export type Facet = (typeof FACETS)[number]
/** Typed, or picked in a list that stays open: rows on their way would be drawn over it. */
const AT_ONCE = ['q', 'open', 'marks', ...FACETS]
export type Changes = Record<string, string | null>
export interface View {
  query: URLSearchParams
  find: string
  /** what the reader hides: typing does not find a person by it */
  hidden: readonly Veil[]
  show: string
  sort: string
  group: boolean
  open: string
  facets: Record<Facet, string[]>
  /** the marks to show, in per cent */
  marks: Bounds
  /** what a module somebody did not hand in counts for, with all modules together */
  missing: Missing
  set: (changes: Changes, push?: boolean) => void
}

/** In the address as `40-85`; an open end is left out. */
function marksIn(text: string): Bounds {
  const [low, high] = text.split('-')
  return { low: numberIn(low), high: numberIn(high) }
}
/** Marks are told to a tenth, so a range ends one before the next begins. */
export const endUnder = (next: number) => Number((next - 0.1).toFixed(1))
export const marksAs = ({ low, high }: Bounds) => (low === null && high === null ? null : `${low ?? ''}-${high ?? ''}`)

const listOf = (query: URLSearchParams, name: string) => (query.get(name) ?? '').split(',').filter(Boolean)
export function useView(): View {
  const { query } = useRoute()
  const hidden = useHiddenKinds()
  const get = (name: string) => query.get(name) ?? ''
  return {
    query,
    find: get('q'),
    hidden,
    show: get('show') || 'all',
    sort: get('sort') || 'result',
    group: query.has('group'),
    open: get('open'),
    facets: {
      level: listOf(query, 'level'),
      stack: listOf(query, 'stack'),
      uses: listOf(query, 'uses'),
      project: listOf(query, 'project'),
      branch: listOf(query, 'branch'),
      band: listOf(query, 'band'),
      needs: listOf(query, 'needs'),
      mark: listOf(query, 'mark'),
    },
    marks: marksIn(get('marks')),
    missing: MISSING.find(one => one === get('missing')) ?? 'out',
    set: (changes, push = false) => {
      go(withQuery('/results', queryNow(), changes), { replace: !push, keepScroll: true, glide: !AT_ONCE.some(name => name in changes) })
    },
  }
}
export const CLEAR = {
  q: null,
  show: null,
  ...ANY_WORK,
  level: null,
  band: null,
  needs: null,
  mark: null,
  marks: null,
} satisfies Changes

function valuesOf(module: Module, learner: Learner, facet: Facet): string[] {
  switch (facet) {
    case 'level':
      return [String(levelsOf(module).indexOf(learner.level))]
    case 'project':
    case 'branch':
    case 'stack':
    case 'uses':
      return workValues(learner, facet)
    case 'band':
      return [String(bandsOf(module).findIndex(band => band.title === learner.band))]
    case 'needs':
      return module.scoring.items
        .filter(item => {
          const mark = markOf(module, learner, item.key)
          return mark.status !== 'na' && mark.status !== 'pass' && lostOf(mark) >= 0.05
        })
        .map(item => item.key)
    case 'mark':
      return module.scoring.items.map(item => `${item.key}:${markOf(module, learner, item.key).status}`)
  }
}

/** The modules drawn as one have several projects and branches a person, so they are not asked for there. */
export const isOffered = (module: Module, facet: Facet): boolean => !isJoined(module) || (facet !== 'project' && facet !== 'branch')

function choicesOf(module: Module, facet: Facet, words: Words): Option[] {
  switch (facet) {
    case 'level':
      return levelsOf(module).map((level, index) => ({ value: String(index), label: level, icon: `level-${Math.min(3, index + 1)}` }))
    case 'band':
      return bandsOf(module).map((band, index) => ({
        value: String(index),
        label: band.title,
        icon: bandIcon(band.tone),
        tone: toneOf(band.tone),
      }))
    case 'needs':
      return module.scoring.items.map(item => ({ value: item.key, label: item.title, icon: itemIcon(words.site, item.key) }))
    case 'mark':
      return module.scoring.items.flatMap(item =>
        STATUS.map(status => ({
          value: `${item.key}:${status}`,
          label: statusWord(module, status),
          short: `${item.title}: ${statusWord(module, status)}`,
          icon: `s-${status}`,
          tone: status,
          group: item.title,
        })),
      )
    case 'project':
    case 'branch':
    case 'stack':
    case 'uses':
      return workChoices(words, facet, {
        modules: [module],
        learners: module.learners,
        tools: module.tools ?? [],
        models: module.models ?? {},
      })
  }
}
/** Each choice is counted among the learners the other filters leave. */
export function facetOptions(module: Module, view: View, facet: Facet, words: Words): Option[] {
  if (!isOffered(module, facet)) return []
  const others = FACETS.filter(other => other !== facet && isOffered(module, other))
  const left = module.learners.filter(learner => others.every(other => fits(valuesOf(module, learner, other), view.facets[other])))
  return countedIn(choicesOf(module, facet, words), module.learners, left, learner => valuesOf(module, learner, facet))
}

/** What typing finds a learner by. */
function textsOf(module: Module, learner: Learner, view: View, words: Words): string[] {
  const { site } = words
  const built = builtKeys(learner).flatMap(key => [techLook(site, key).name, techLook(site, key).also])
  const project = [projectName(words, module, learner.project), module.projects[learner.project] ?? '']
  const { hidden } = view
  const own = [
    searchable(learner.name, hidden, 'person'),
    searchable(learner.repo, hidden, 'person'),
    searchable(learner.branch, hidden, 'branch'),
  ]
  return [...own, ...[...project, learner.band, learner.level, ...built].map(text => searchable(text, hidden))]
}
export const matches = (module: Module, learner: Learner, view: View, words: Words): boolean =>
  hasAll(view.find, ...textsOf(module, learner, view, words))

function isShown(module: Module, learner: Learner, view: View, words: Words): boolean {
  return (
    matches(module, learner, view, words) &&
    (view.show === 'all' || (view.show === 'yes') === learner.passed) &&
    FACETS.every(facet => !isOffered(module, facet) || fits(valuesOf(module, learner, facet), view.facets[facet])) &&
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
  return Array.from({ length: 100 / STEP }, (_, index) => [
    index * STEP,
    (index + 1) * STEP,
    places.filter(place => place === index).length,
  ])
}

/** The marks of one column of the chart, its end just under where the next one starts. */
export function spreadMarks({ site }: Words, index: number): string | null {
  const next = site.spread[index + 1]
  return marksAs({ low: site.spread[index] || null, high: next === undefined ? null : endUnder(next) })
}
export function spreadLabel({ site, digits }: Words, index: number): string {
  const [from = 0, next] = [site.spread[index], site.spread[index + 1]]
  return `${digits(from)}–${digits(next === undefined ? 100 : next - 1)}%`
}
