// The runs of every repo in one list, and what the address asks to see of them.
import type { Learner, News, Run } from '@/lib/dto'
import { RUN_RESULTS } from '@/lib/enums'
import type { RunResult } from '@/lib/enums.generated'
import { moduleKeyOf } from '@/lib/results'
import { CHECKER } from '@/lib/runs'
import { eventIcon, moduleIcon, workflowIcon } from '@/lib/signs'
import { isAsked, type Asked } from '@/lib/uses'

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

export const FILTERS = ['module', 'repo', 'workflow', 'event', 'branch'] as const
export type Filter = (typeof FILTERS)[number]
export const FILTER_ICON: Readonly<Record<Filter, string>> = {
  module: 'folder',
  repo: 'fork',
  workflow: 'diagram',
  event: 'play',
  branch: 'branch',
}
const VALUE: Readonly<Record<Filter, (item: RunItem) => string>> = {
  /* the checker's own runs are of no module, and stand under its own name */
  module: item => moduleKeyOf(item.id),
  repo: item => item.id,
  workflow: item => item.run.name,
  event: item => item.run.event,
  branch: item => item.run.branch,
}
export const valueOf = (item: RunItem, filter: Filter): string => VALUE[filter](item)
const SIGN: Readonly<Partial<Record<Filter, (value: string) => string>>> = { module: moduleIcon, workflow: workflowIcon, event: eventIcon }
export const signOf = (value: string, filter: Filter): string => SIGN[filter]?.(value) ?? FILTER_ICON[filter]

/** What belongs to one module: only the picked ones' is offered, and another module drops it from the address. */
export const OF_ONE_MODULE: Readonly<Partial<Record<Filter, null>>> = { repo: null, branch: null }
export const isInModules = (item: RunItem, picked: readonly string[]) => !picked.length || picked.includes(valueOf(item, 'module'))

export interface Wanted {
  result: string
  picked: Readonly<Record<Filter, readonly string[]>>
}
export function wantedOf(query: URLSearchParams): Wanted {
  const list = (name: Filter) => (query.get(name) ?? '').split(',').filter(Boolean)
  return {
    result: query.get('result') ?? 'all',
    picked: { module: list('module'), repo: list('repo'), workflow: list('workflow'), event: list('event'), branch: list('branch') },
  }
}
export const isWanted = (item: RunItem, { result, picked }: Wanted): boolean =>
  (result === 'all' || item.run.result === result) &&
  FILTERS.every(filter => !picked[filter].length || picked[filter].includes(valueOf(item, filter)))

/** The checker's own runs belong to no learner, so they leave when a stack or a tool is asked for. */
export const isMadeWith = ({ learner }: RunItem, asked: Asked): boolean =>
  learner ? isAsked(learner, asked) : !asked.stack.length && !asked.uses.length

export const countBy = (items: readonly RunItem[], result: RunResult) => items.filter(item => item.run.result === result).length

const DAY_MS = 86_400_000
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
  return Array.from({ length: count }, (_, at) => {
    const day = new Date(Date.parse(first) + at * DAY_MS).toISOString().slice(0, 10)
    return { day, counts: days.get(day) ?? { passed: 0, failed: 0, stopped: 0, running: 0 } }
  })
}

/** The time half of the runs took less than. */
export function middleOf(items: readonly RunItem[]): number | null {
  const times = items
    .flatMap(({ run }) => (run.result === 'running' || run.seconds === null ? [] : [run.seconds]))
    .toSorted((one, two) => one - two)
  return times[Math.floor(times.length / 2)] ?? null
}
