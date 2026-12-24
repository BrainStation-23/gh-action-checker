// The questions the activity views ask of the counts the server sends.
import { DAY_MS } from '@/lib/calendar'
import { sumOf } from '@/lib/numbers'
import type { Amount } from '@/components/charts/types'
import type { Activity, ActivityEntry, Day, Language, Learner, Lock, ModelFound, Proof, RepoActivity, Site, Tool } from '@/lib/dto'
import { COMMIT_HUE, COMMIT_KINDS, FILE_HUE, FILE_KINDS, PROOF_KINDS } from '@/lib/enums'
import { MODEL_SOURCE, type CommitKind, type FileKind } from '@/lib/enums.generated'
import type { Move } from '@/lib/ribbons'
import { languageLook } from '@/lib/tech'

export interface Row {
  learner: Learner
  repo: RepoActivity
}

export const isRead = (entry: ActivityEntry | undefined): entry is RepoActivity => entry?.state === 'ready' && entry.commits > 0
/** What to say of a repo with nothing to show: with a lock date it is the date, not an empty repo. */
export const emptyWord = (entry: ActivityEntry | undefined, lock: Lock | undefined): string =>
  lock && entry?.state === 'ready' ? 'lock.none' : 'act.empty'
export const isWaiting = (entry: ActivityEntry | undefined): boolean => !entry || entry.state === 'waiting'

export function rowsOf(activity: Activity, learners: readonly Learner[]): Row[] {
  return learners.flatMap(learner => {
    const repo = activity.learners[learner.id]
    return isRead(repo) ? [{ learner, repo }] : []
  })
}

const FEW_DAYS = 36
export interface Bucket {
  key: string
  from: string
  to: string
}
const dayText = (time: number) => new Date(time).toISOString().slice(0, 10)

export const bucketsOf = (repos: readonly RepoActivity[]): Bucket[] => bucketsBetween(repos.flatMap(repo => repo.days.map(([day]) => day)))

/** Every day from the first to the last, or every seven days when there are too many to draw. */
export function bucketsBetween(found: readonly string[]): Bucket[] {
  const days = found.toSorted()
  const [first, last] = [days[0], days.at(-1)]
  if (!first || !last) return []
  const [start, end] = [Date.parse(first), Date.parse(last)]
  const step = (end - start) / DAY_MS < FEW_DAYS ? 1 : 7
  const count = Math.floor((end - start) / DAY_MS / step) + 1
  return Array.from({ length: count }, (_, index) => {
    const from = start + index * step * DAY_MS
    return { key: dayText(from), from: dayText(from), to: dayText(from + (step - 1) * DAY_MS) }
  })
}

export const METRICS = ['commits', 'lines', 'signed'] as const
export type Metric = (typeof METRICS)[number]
export const METRIC_ICON: Readonly<Record<Metric, string>> = { commits: 'commit', lines: 'plusminus', signed: 'spark' }
const METRIC_OF: Readonly<Record<Metric, (day: Day) => number>> = {
  commits: ([, commits]) => commits,
  lines: ([, , added, removed]) => added + removed,
  signed: ([, , , , signed]) => signed,
}
export const within = (days: readonly Day[], bucket: Bucket): Day[] => days.filter(([day]) => day >= bucket.from && day <= bucket.to)
export const amountIn = (days: readonly Day[], bucket: Bucket, metric: Metric): number => sumOf(within(days, bucket), METRIC_OF[metric])
export const totalOf = (repo: RepoActivity, metric: Metric): number => sumOf(repo.days, METRIC_OF[metric])

/** What each bucket added and what stood at its end. */
export function runningTotal(repos: readonly RepoActivity[], metric: Metric): { bucket: Bucket; fresh: number; total: number }[] {
  const days = repos.flatMap(repo => repo.days)
  let total = 0
  return bucketsOf(repos).map(bucket => {
    const fresh = amountIn(days, bucket, metric)
    total += fresh
    return { bucket, fresh, total }
  })
}

export function movesOf(repos: readonly RepoActivity[]): Move<CommitKind, FileKind>[] {
  return repos.flatMap(repo => repo.moves.map(([from, to, amount]) => ({ from, to, amount })))
}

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
export const dayKindsIn = (repos: readonly RepoActivity[], bucket: Bucket, name: (kind: CommitKind) => string) =>
  totals(
    COMMIT_KINDS.values,
    COMMIT_HUE,
    repos.flatMap(repo => repo.dayKinds.filter(([day]) => day >= bucket.from && day <= bucket.to).map(([, kinds]) => kinds)),
    name,
  )
export const fileKinds = (repos: readonly RepoActivity[], name: (kind: FileKind) => string) =>
  totals(
    FILE_KINDS.values,
    FILE_HUE,
    repos.map(repo => repo.fileKinds),
    name,
  )

/* from sky to dawn, then the two that stand apart from them */
const LANGUAGE_HUES = ['hue-tile-sky', 'hue-tile-violet', 'hue-tile-pink', 'hue-tile-peach', 'hue-chart-2', 'hue-chart-3']
/** Languages of all repos by lines, the largest first; the ones after the sixth share one quiet colour. */
export function languagesOf(site: Site, repos: readonly RepoActivity[]): Amount[] {
  const found = new Map<string, Language>()
  for (const one of repos.flatMap(repo => repo.languages)) {
    const before = found.get(one.name)
    found.set(one.name, { ...one, lines: one.lines + (before?.lines ?? 0), files: one.files + (before?.files ?? 0) })
  }
  return [...found.values()]
    .toSorted((one, two) => two.lines - one.lines)
    .map(({ name, lines }, index) => {
      const look = languageLook(site, name)
      return { key: name, label: look.name, icon: look.icon, value: lines, hue: LANGUAGE_HUES[index] ?? 'hue-chart-rest' }
    })
}

export const proofsOf = (repo: RepoActivity, tool: string): Proof[] => repo.tools.find(one => one.key === tool)?.proofs ?? []
/** The surest proof there is: PROOF_KIND lists them from the surest down. */
export const surest = (proofs: readonly Proof[]): Proof | undefined =>
  proofs.toSorted((one, two) => PROOF_KINDS.values.indexOf(one.kind) - PROOF_KINDS.values.indexOf(two.kind))[0]
/** Whether more than a hint says that a tool was used. */
export const isUsed = (repos: readonly RepoActivity[], tool: string): boolean =>
  repos.some(repo => repo.tools.some(one => one.key === tool && one.strength !== 'hint'))
export const toolsSeen = (activity: Activity, repos: readonly RepoActivity[]): { seen: Tool[]; unseen: Tool[] } => {
  const isSeen = (tool: Tool) => repos.some(repo => proofsOf(repo, tool.key).length)
  return { seen: activity.tools.filter(isSeen), unseen: activity.tools.filter(tool => !isSeen(tool)) }
}
/** Every model found, once, by its surest proof and with the counts of that proof added up. */
export function modelsOf(repos: readonly RepoActivity[]): ModelFound[] {
  const found = new Map<string, ModelFound>()
  const rank = (one: ModelFound) => MODEL_SOURCE.indexOf(one.source)
  for (const one of repos.flatMap(repo => repo.models).toSorted((first, second) => rank(first) - rank(second))) {
    const before = found.get(one.model)
    if (!before) found.set(one.model, one)
    else if (before.source === one.source) found.set(one.model, { ...before, count: before.count + one.count })
  }
  return [...found.values()]
}

/** Commits by weekday and hour of all repos: 168 counts, Monday 0:00 first. */
export const hoursOf = (repos: readonly RepoActivity[]): number[] =>
  Array.from({ length: 168 }, (_, index) => sumOf(repos, repo => repo.hours[index] ?? 0))
export const activeDays = (repos: readonly RepoActivity[]): number => new Set(repos.flatMap(repo => repo.days.map(([day]) => day))).size
