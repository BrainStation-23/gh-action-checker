// Asking for repos by what they are made of and worked on with: stacks, AI tools and methods, models, languages.
import { groupBy } from '@/lib/group'
import type { Learner, Tool, Uses } from '@/lib/dto'
import { modelIcon } from '@/lib/signs'
import { builtKeys, languageLook, techGroups } from '@/lib/tech'
import type { Words } from '@/lib/words'
import type { Option } from '@/components/ui/select'

const USE_KINDS = ['assistant', 'method', 'model', 'language'] as const satisfies readonly (keyof Uses)[]
const KIND_ICON: Readonly<Record<Exclude<keyof Uses, 'model'>, string>> = { assistant: 'spark', method: 'it-aidlc', language: 'code' }

/** Each thing a repo uses as `kind:name`, so one filter can ask for several kinds. */
export const usesOf = ({ uses }: Learner): string[] => (uses ? USE_KINDS.flatMap(kind => uses[kind].map(name => `${kind}:${name}`)) : [])

const kindOf = (value: string) => (value.includes(':') ? (value.split(':', 1)[0] ?? '') : '')
/** Values of one kind widen what fits; another kind narrows it. */
export const fits = (has: readonly string[], wanted: readonly string[]): boolean =>
  [...groupBy(wanted, kindOf).values()].every(group => group.some(value => has.includes(value)))

export function stackOptions({ site, t }: Words, learners: readonly Learner[]): Option[] {
  const counts = new Map<string, number>()
  for (const key of learners.flatMap(learner => [...new Set(builtKeys(learner))])) counts.set(key, (counts.get(key) ?? 0) + 1)
  return techGroups(site, [...counts.keys()]).flatMap(({ kind, list }) =>
    list.map(({ key, name, icon }) => ({
      value: key,
      label: name,
      icon,
      group: t(`tech.${kind}`),
      count: counts.get(key) ?? 0,
    })),
  )
}

export function toolOptions({ site, t }: Words, learners: readonly Learner[], tools: readonly Tool[]): Option[] {
  const counts = new Map<string, number>()
  for (const value of learners.flatMap(usesOf)) counts.set(value, (counts.get(value) ?? 0) + 1)
  return USE_KINDS.flatMap(kind =>
    [...counts]
      .filter(([value]) => kindOf(value) === kind)
      .toSorted((one, two) => two[1] - one[1])
      .map(([value, count]) => {
        const name = value.slice(kind.length + 1)
        const look = kind === 'language' ? languageLook(site, name) : tools.find(one => one.key === name)
        const icon = look?.icon ?? (kind === 'model' ? modelIcon(name) : KIND_ICON[kind])
        return { value, count, label: look?.name ?? name, icon, group: t(`uses.${kind}`) }
      }),
  )
}

export interface Asked {
  stack: readonly string[]
  uses: readonly string[]
}
export const askedOf = (query: URLSearchParams): Asked => {
  const list = (name: string) => (query.get(name) ?? '').split(',').filter(Boolean)
  return { stack: list('stack'), uses: list('uses') }
}
export const isAsked = (learner: Learner, { stack, uses }: Asked): boolean => fits(builtKeys(learner), stack) && fits(usesOf(learner), uses)
