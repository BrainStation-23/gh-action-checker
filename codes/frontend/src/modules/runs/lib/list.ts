// The runs of every repo in one list, and what the address asks to see of them.
import { DAY_MS } from '@/lib/calendar'
import type { Learner, News, Run } from '@/lib/dto'
import { RUN_RESULTS } from '@/lib/enums'
import type { RunResult } from '@/lib/enums.generated'
import { moduleKeyOf } from '@/lib/results'
import { CHECKER } from '@/lib/runs'
import { eventIcon, moduleIcon, workflowIcon } from '@/lib/signs'
import { branchKey } from '@/lib/branch'
import { fits, WORK_ICON, workValues, type WorkKind } from '@/lib/uses'
import type { Range } from '@/components/ui/date-range'

export interface RunItem {
  /** the repo's name on the server: a learner's id, or the checker */
  id: string
  repo: string
  run: Run
  learner?: Learner
}

export function itemsOf(news: News | null, learners: readonly Learner[], own: string, fresh: readonly Run[] | undefined): RunItem[] {
  const mine = fresh ?? (news?.checker.state === 'ready' ? news.checker.runs.last : [])
  const theirs = learners.flatMap(learner => {
    const entry = news?.learners[learner.id]
    return entry?.state === 'ready' ? entry.runs.last.map((run): RunItem => ({ id: learner.id, repo: learner.repo, run, learner })) : []
  })
  return [...mine.map((run): RunItem => ({ id: CHECKER, repo: own, run })), ...theirs].toSorted((one, two) =>
    two.run.at.localeCompare(one.run.at),
  )
}

export const FILTERS = ['module', 'project', 'repo', 'branch', 'workflow', 'event', 'stack', 'uses'] as const
export type Filter = (typeof FILTERS)[number]
export const FILTER_ICON: Readonly<Record<Filter, string>> = {
  ...WORK_ICON,
  module: 'layers',
  repo: 'fork',
  workflow: 'diagram',
  event: 'play',
}
/* the checker's own runs belong to no learner: they leave when a project, a stack or a tool is asked for */
const about = (kind: WorkKind) => (item: RunItem) => (item.learner ? workValues(item.learner, kind) : [])
const VALUES: Readonly<Record<Filter, (item: RunItem) => string[]>> = {
  /* they are of no module either, and stand under their own name */
  module: item => [moduleKeyOf(item.id)],
  project: about('project'),
  repo: item => [item.id],
  branch: item => [branchKey(item.run.branch)],
  workflow: item => [item.run.name],
  event: item => [item.run.event],
  stack: about('stack'),
  uses: about('uses'),
}
export const valuesOf = (item: RunItem, filter: Filter): string[] => VALUES[filter](item)
const SIGN: Readonly<Partial<Record<Filter, (value: string) => string>>> = { module: moduleIcon, workflow: workflowIcon, event: eventIcon }
export const signOf = (value: string, filter: Filter): string => SIGN[filter]?.(value) ?? FILTER_ICON[filter]

/** What belongs to one module: only the picked ones' is offered, and another module drops it from the address. */
export const OF_ONE_MODULE: Readonly<Partial<Record<Filter, null>>> = { project: null, repo: null, branch: null, stack: null, uses: null }
export const ANY_RUN = { result: null, from: null, to: null, module: null, workflow: null, event: null, ...OF_ONE_MODULE }

export interface Wanted {
  result: string
  picked: Readonly<Record<Filter, readonly string[]>>
  /** the first and the last moment, YYYY-MM-DDTHH:MM; an open end is empty */
  range: Range
}
export function wantedOf(read: (name: string) => string): Wanted {
  const list = (name: Filter) => read(name).split(',').filter(Boolean)
  return {
    result: read('result') || 'all',
    picked: {
      module: list('module'),
      project: list('project'),
      repo: list('repo'),
      branch: list('branch'),
      workflow: list('workflow'),
      event: list('event'),
      stack: list('stack'),
      uses: list('uses'),
    },
    range: { from: read('from'), to: read('to') },
  }
}

const MOMENT = 16
/** Only the tools are of several kinds; a workflow can have a colon in its name. */
const ONE_KIND = () => ''
const isPicked = (item: RunItem, filter: Filter, picked: readonly string[]): boolean =>
  fits(valuesOf(item, filter), picked, filter === 'uses' ? undefined : ONE_KIND)
/** `but`: the filter whose own choices are being counted. */
export function isWanted(item: RunItem, { picked, range }: Wanted, but?: Filter): boolean {
  const moment = item.run.at.slice(0, MOMENT)
  if ((range.from && moment < range.from) || (range.to && moment > range.to)) return false
  return FILTERS.every(filter => filter === but || isPicked(item, filter, picked[filter]))
}
export const isOf = ({ run }: RunItem, result: string) => result === 'all' || run.result === result
/** The runs a filter offers its choices from. */
export const poolOf = (items: readonly RunItem[], filter: Filter, { picked }: Wanted): RunItem[] =>
  filter in OF_ONE_MODULE ? items.filter(item => isPicked(item, 'module', picked.module)) : [...items]

export const countBy = (items: readonly RunItem[], result: RunResult) => items.filter(item => item.run.result === result).length

/** Runs of each day by how they came out, the oldest day first; a day without one is there too. */
export function daysOf(items: readonly RunItem[]): { day: string; counts: Record<RunResult, number> }[] {
  const days = new Map<string, Record<RunResult, number>>()
  for (const { run } of items.toReversed()) {
    const day = run.at.slice(0, 10)
    const counts = days.get(day) ?? { passed: 0, failed: 0, stopped: 0, running: 0 }
    counts[RUN_RESULTS.or(run.result, 'stopped')] += 1
    days.set(day, counts)
  }
  const [first, last] = [[...days.keys()].at(0), [...days.keys()].at(-1)]
  if (!first || !last) return []
  const count = (Date.parse(last) - Date.parse(first)) / DAY_MS + 1
  return Array.from({ length: count }, (_, index) => {
    const day = new Date(Date.parse(first) + index * DAY_MS).toISOString().slice(0, 10)
    return { day, counts: days.get(day) ?? { passed: 0, failed: 0, stopped: 0, running: 0 } }
  })
}

const hasEnded = ({ result }: Run) => result === 'passed' || result === 'failed'
/** The time half of the runs took less than. One that was stopped says nothing of how long a run takes. */
export function middleOf(items: readonly RunItem[]): number | null {
  const times = items.flatMap(({ run }) => (hasEnded(run) && run.seconds !== null ? [run.seconds] : [])).toSorted((one, two) => one - two)
  const [low, high] = [times[Math.ceil(times.length / 2) - 1], times[Math.floor(times.length / 2)]]
  return low === undefined || high === undefined ? null : Math.round((low + high) / 2)
}

/** Runs from before the newest ones that are read. */
export function olderIn(news: News | null, items: readonly RunItem[]): number {
  if (!news) return 0
  const ids = new Set(items.map(({ id }) => id))
  const entries = [...ids].map(id => (id === CHECKER ? news.checker : news.learners[id]))
  return entries.reduce((sum, entry) => sum + (entry?.state === 'ready' ? entry.runs.total - entry.runs.read : 0), 0)
}
