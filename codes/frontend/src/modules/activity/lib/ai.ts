// What a repo shows of the work with AI beside its commits: the instructions it kept, and the tokens it may have taken.
import { sumOf } from '@/lib/numbers'
import type { Amount } from '@/components/charts/types'
import type { Activity, Learner, LogKinds, Part, RepoActivity, Road, Stage, Tokens, Way, WayFound } from '@/lib/dto'
import { EVENT_HUE } from '@/lib/enums'
import type { LogEvent, StagePhase } from '@/lib/enums.generated'
import { bucketsBetween, type Bucket } from '@/modules/activity/lib/activity'

export interface Rule {
  check: string
  name: string
  detail: string
  kept: boolean
}
const COUNTS: ReadonlySet<Part['status']> = new Set(['pass', 'partial', 'fail', 'missing'])

/** The instructions a repo was checked against. A part that does not apply to it is left out. */
export function rulesOf(learner: Learner, checks: readonly string[]): Rule[] {
  return checks.flatMap(check =>
    (learner.checks[check]?.items ?? [])
      .filter(part => COUNTS.has(part.status))
      .map(part => ({ check, name: part.name ?? check, detail: part.detail ?? '', kept: part.status === 'pass' })),
  )
}
export const keptOf = (rules: readonly Rule[]): number => rules.filter(rule => rule.kept).length

/** Both ends of the guess, or the one number when they are the same. */
export const rangeOf = (say: (value: number) => string, { least, most }: Pick<Tokens, 'least' | 'most'>): string =>
  say(least) === say(most) ? say(most) : `${say(least)} – ${say(most)}`

const PARTS = ['documents', 'code', 'asked', 'helpers'] as const
const PART_HUE = { documents: 'hue-dawn', code: 'hue-chart-3', asked: 'hue-chart-4', helpers: 'hue-chart-6' } as const
/** What the guess is made of; the first two are the low end, all four the high one. */
export const tokenParts = (tokens: Tokens, name: (part: (typeof PARTS)[number]) => string): Amount[] =>
  PARTS.map(part => ({ key: part, label: name(part), value: tokens[part], hue: PART_HUE[part] }))

/** The ways that found something in a repo, in the order of the catalogue, and the ones that did not. */
export function waysOf({ ways }: Pick<Activity, 'ways'>, repo: RepoActivity): { found: (Way & WayFound)[]; missed: Way[] } {
  const wayByKey = new Map(repo.ways.map(one => [one.key, one]))
  return {
    found: ways.flatMap(way => {
      const one = wayByKey.get(way.key)
      return one ? [{ ...way, ...one }] : []
    }),
    missed: ways.filter(way => !wayByKey.has(way.key)),
  }
}

/** What a person and the AI said to each other. The other entries of a log are the AI's own notes. */
export const TALK = ['prompt', 'answer', 'approval', 'sent_back', 'question'] as const satisfies readonly LogEvent[]
export const NOTES = ['step', 'helper', 'paper', 'check', 'stage', 'other'] as const satisfies readonly LogEvent[]
export const kindsOf = (counts: readonly LogKinds[], kinds: readonly LogEvent[], name: (kind: LogEvent) => string): Amount<LogEvent>[] =>
  kinds.map(kind => ({ key: kind, label: name(kind), value: sumOf(counts, count => count[kind] ?? 0), hue: EVENT_HUE[kind] }))

/** The talk of each day, or of each week when there are many. */
export function talkBuckets(logs: readonly RepoActivity['log'][]): { bucket: Bucket; kinds: LogKinds[] }[] {
  const days = logs.flatMap(log => log.events.filter(([, kinds]) => TALK.some(kind => kinds[kind])))
  return bucketsBetween(days.map(([day]) => day)).map(bucket => ({
    bucket,
    kinds: days.filter(([day]) => day >= bucket.from && day <= bucket.to).map(([, kinds]) => kinds),
  }))
}

/** The end of each path, with the first folder it takes to tell the paths apart. */
export function endsOf(paths: readonly string[]): string[] {
  const split = paths.map(path => path.split('/'))
  return split.map((mine, index) => {
    const end = (parts: readonly string[], size: number) => parts.slice(-size).join('/')
    let size = 1
    while (size < mine.length && split.some((other, place) => place !== index && end(other, size) === end(mine, size))) size++
    const file = mine.at(-1) ?? ''
    return size > 2 ? `${mine.at(-size)}/…/${file}` : end(mine, size)
  })
}

export interface PhasePart {
  phase: StagePhase
  done: number
  /** without the skipped ones */
  stages: Stage[]
}
/** The stages of a road that count, by the part of the method they belong to, in the order the state file names them. */
export function phasesOf(road: Road): PhasePart[] {
  const count = road.list.filter(([, state]) => state !== 'skipped')
  return [...new Set(count.map(([, , phase]) => phase))].map(phase => {
    const stages = count.filter(([, , stage]) => stage === phase)
    return { phase, stages, done: stages.filter(([, state]) => state === 'done').length }
  })
}
