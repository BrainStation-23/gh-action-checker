// What the pictures of the six signs are drawn from: the steps up to the lock date.
import type { Grown, GrowthStep, Tally } from '@/lib/dto'
import { daysBetween } from '@/lib/calendar'
import { COMMIT_SIZE, FILE_KIND, type CommitSize, type FileKind } from '@/lib/enums.generated'

const [CODE, TEST, DOCS] = (['code', 'test', 'docs'] as const satisfies readonly FileKind[]).map(kind => FILE_KIND.indexOf(kind)) as [
  number,
  number,
  number,
]
/** More marks than this in one picture are gathered. */
const MOST = 60

export const countedOf = ({ steps, locked }: Grown): readonly GrowthStep[] => steps.slice(0, locked ?? steps.length)
export const shareOf = ([part, whole]: Tally) => (whole ? part / whole : 0)

/** A list in at most so many even parts. */
function gathered<One>(list: readonly One[], most = MOST): One[][] {
  const every = Math.max(1, Math.ceil(list.length / most))
  return Array.from({ length: Math.ceil(list.length / every) }, (_, index) => list.slice(index * every, (index + 1) * every))
}

export interface Column {
  key: string
  steps: readonly GrowthStep[]
  /** 0 to 1 */
  up: number
  /** the largest commit is in it */
  top: boolean
}
/** Every commit by the lines it added; of several in one column the largest. */
export function columnsOf(steps: readonly GrowthStep[]): Column[] {
  const most = Math.max(1, ...steps.map(step => step.added))
  const largest = steps.findIndex(step => step.added === most)
  let from = 0
  return gathered(steps).map(list => {
    const start = from
    from += list.length
    const top = largest >= start && largest < from
    return { key: list[0]?.sha ?? '', steps: list, up: Math.max(...list.map(step => step.added)) / most, top }
  })
}

export interface SizeCount {
  size: CommitSize
  count: number
  /** counts as a small commit */
  small: boolean
}
/** Commits by size. The sizes that count as small are those the sign has added up. */
export function sizesOf(steps: readonly GrowthStep[], [part]: Tally): SizeCount[] {
  let sum = 0
  return COMMIT_SIZE.map(size => {
    const count = steps.filter(step => step.size === size).length
    const small = sum < part
    sum += count
    return { size, count, small }
  })
}

export interface DayCell {
  days: readonly string[]
  count: number
}
/** A cell for every day from the first commit to the last; over a very long time a cell is several days. */
export function daysOf(steps: readonly GrowthStep[]): DayCell[] {
  const counts = new Map<string, number>()
  for (const { at: time } of steps) counts.set(time.slice(0, 10), (counts.get(time.slice(0, 10)) ?? 0) + 1)
  const known = [...counts.keys()].sort()
  const [first, last] = [known[0], known.at(-1)]
  if (!first || !last) return []
  return gathered(daysBetween(first, last)).map(days => ({ days, count: days.reduce((sum, day) => sum + (counts.get(day) ?? 0), 0) }))
}

export interface Pair {
  key: string
  /** the commits it stands for, and how many of them came with tests */
  count: number
  tested: number
}
/** The commits that touched code, and whether tests were touched too. */
export const pairsOf = (steps: readonly GrowthStep[]): Pair[] =>
  gathered(steps.filter(step => step.fresh[CODE] !== null)).map(list => ({
    key: list[0]?.sha ?? '',
    count: list.length,
    tested: list.filter(step => step.fresh[TEST] !== null).length,
  }))

const running = (steps: readonly GrowthStep[], measure: (step: GrowthStep) => number): number[] => {
  let sum = 0
  return steps.map(step => (sum += measure(step)))
}
/** Document lines written up to each commit, and the commit the code began with. */
export const papersOf = (steps: readonly GrowthStep[]) => ({
  written: running(steps, step => step.fresh[DOCS] ?? 0),
  code: steps.findIndex(step => step.firsts.includes('code')),
})
/** All lines ever added up to each commit, and those that stood then. */
export const keptOf = (steps: readonly GrowthStep[]) => ({
  added: running(steps, step => step.added),
  stands: steps.map(step => step.sizes.reduce((sum, lines) => sum + lines, 0)),
})
