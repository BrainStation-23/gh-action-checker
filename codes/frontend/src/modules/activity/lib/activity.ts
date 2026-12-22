// The questions the activity views ask of the counts the server sends.
import type { Amount } from '@/components/charts/types'
import type { Activity, ActivityEntry, Day, Language, Learner, Proof, RepoActivity, Tool } from '@/lib/dto'
import { COMMIT_HUE, COMMIT_KINDS, FILE_HUE, FILE_KINDS, PROOF_KINDS } from '@/lib/enums'
import type { CommitKind, FileKind } from '@/lib/enums.generated'

export interface Row {
  learner: Learner
  repo: RepoActivity
}

export const isRead = (entry: ActivityEntry | undefined): entry is RepoActivity => entry?.state === 'ready' && entry.commits > 0
export const isWaiting = (entry: ActivityEntry | undefined): boolean => !entry || entry.state === 'waiting'

export function rowsOf(activity: Activity, learners: readonly Learner[]): Row[] {
  return learners.flatMap(learner => {
    const repo = activity.learners[learner.id]
    return isRead(repo) ? [{ learner, repo }] : []
  })
}

export const sumOf = <Item>(list: readonly Item[], pick: (item: Item) => number): number => list.reduce((sum, item) => sum + pick(item), 0)

const DAY = 86_400_000
const FEW_DAYS = 36
export interface Bucket {
  key: string
  from: string
  to: string
}
const dayText = (time: number) => new Date(time).toISOString().slice(0, 10)

/** Every day from the first commit to the last, or every seven days when there are too many to draw. */
export function bucketsOf(repos: readonly RepoActivity[]): Bucket[] {
  const days = repos.flatMap(repo => repo.days.map(([day]) => day)).toSorted()
  const [first, last] = [days[0], days.at(-1)]
  if (!first || !last) return []
  const [start, end] = [Date.parse(first), Date.parse(last)]
  const step = (end - start) / DAY < FEW_DAYS ? 1 : 7
  const count = Math.floor((end - start) / DAY / step) + 1
  return Array.from({ length: count }, (_, at) => {
    const from = start + at * step * DAY
    return { key: dayText(from), from: dayText(from), to: dayText(from + (step - 1) * DAY) }
  })
}

export const METRICS = ['commits', 'lines', 'signed'] as const
export type Metric = (typeof METRICS)[number]
const METRIC_OF: Readonly<Record<Metric, (day: Day) => number>> = {
  commits: ([, commits]) => commits,
  lines: ([, , added, removed]) => added + removed,
  signed: ([, , , , signed]) => signed,
}
export const within = (days: readonly Day[], bucket: Bucket): Day[] => days.filter(([day]) => day >= bucket.from && day <= bucket.to)
export const amountIn = (days: readonly Day[], bucket: Bucket, metric: Metric): number => sumOf(within(days, bucket), METRIC_OF[metric])
export const totalOf = (repo: RepoActivity, metric: Metric): number => sumOf(repo.days, METRIC_OF[metric])

/** Counts of a closed list added up, in the list's own order and with its colours. */
function totals<Kind extends string>(
  kinds: readonly Kind[],
  hues: Readonly<Record<Kind, string>>,
  counts: readonly Partial<Record<Kind, number>>[],
  name: (kind: Kind) => string,
): Amount<Kind>[] {
  return kinds.map(kind => ({ key: kind, label: name(kind), value: sumOf(counts, count => count[kind] ?? 0), hue: hues[kind] }))
}
export const commitKinds = (repos: readonly RepoActivity[], name: (kind: CommitKind) => string) =>
  totals(
    COMMIT_KINDS.values,
    COMMIT_HUE,
    repos.map(repo => repo.kinds),
    name,
  )
export const fileKinds = (repos: readonly RepoActivity[], name: (kind: FileKind) => string) =>
  totals(
    FILE_KINDS.values,
    FILE_HUE,
    repos.map(repo => repo.fileKinds),
    name,
  )

export const SERIES = 6
/** Languages of all repos by lines, the largest first; the ones after the sixth share one quiet colour. */
export function languagesOf(repos: readonly RepoActivity[]): Amount[] {
  const found = new Map<string, Language>()
  for (const one of repos.flatMap(repo => repo.languages)) {
    const before = found.get(one.name)
    found.set(one.name, { ...one, lines: one.lines + (before?.lines ?? 0), files: one.files + (before?.files ?? 0) })
  }
  return [...found.values()]
    .toSorted((one, two) => two.lines - one.lines)
    .map(({ name, lines }, at) => ({
      key: name,
      label: name,
      value: lines,
      hue: at < SERIES ? `var(--chart-${at + 1})` : 'var(--chart-rest)',
    }))
}

export const proofsOf = (repo: RepoActivity, tool: string): Proof[] => repo.tools.find(one => one.key === tool)?.proofs ?? []
/** The surest proof there is: PROOF_KIND lists them from the surest down. */
export const surest = (proofs: readonly Proof[]): Proof | undefined =>
  proofs.toSorted((one, two) => PROOF_KINDS.values.indexOf(one.kind) - PROOF_KINDS.values.indexOf(two.kind))[0]
export const toolsSeen = (activity: Activity, repos: readonly RepoActivity[]): { seen: Tool[]; unseen: Tool[] } => {
  const { yes = [], no = [] } = Object.groupBy(activity.tools, tool => (repos.some(repo => proofsOf(repo, tool.key).length) ? 'yes' : 'no'))
  return { seen: yes, unseen: no }
}
export function modelsOf(repos: readonly RepoActivity[]): [name: string, commits: number][] {
  const found = new Map<string, number>()
  for (const [name, count] of repos.flatMap(repo => repo.models)) found.set(name, (found.get(name) ?? 0) + count)
  return [...found].toSorted(([, one], [, two]) => two - one)
}

/** Commits by weekday and hour of all repos: 168 counts, Monday 0:00 first. */
export const hoursOf = (repos: readonly RepoActivity[]): number[] =>
  Array.from({ length: 168 }, (_, at) => sumOf(repos, repo => repo.hours[at] ?? 0))
export const activeDays = (repos: readonly RepoActivity[]): number => new Set(repos.flatMap(repo => repo.days.map(([day]) => day))).size
