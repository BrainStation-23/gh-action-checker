// Every module as one: the modules stand where the scored items of a module do, so whatever draws a module draws them all.
// A person is in several modules under the same name, which is the second half of a learner's id.
import type { Built, Check, Learner, Mark, Module, Shown, Status } from '@/lib/dto'
import type { Missing } from '@/lib/enums.generated'
import { bandsOf, leftToPass, keyOf } from '@/lib/results'
import type { Words } from '@/lib/words'

export const EVERY = 'all'
export const isJoined = (module: { key: string }) => module.key === EVERY

export const personOf = ({ id }: Pick<Learner, 'id'>) => id.slice(id.indexOf('--') + 2)
const FULL = 100
/** What a result counts for beside the results of other modules. */
const shareOf = ({ earned, total }: Learner) => (total ? (FULL * earned) / total : 0)
/** To one decimal, here for every place that shows it: two ways to round the same marks differ now and then. */
const percentOf = (earned: number, total: number) => (total ? Math.round((earned / total) * 1000) / 10 : 0)
/** What one person has over the modules they handed in. */
export const overall = (learners: readonly Learner[]) =>
  percentOf(
    learners.reduce((sum, learner) => sum + shareOf(learner), 0),
    learners.length * FULL,
  )
/** Week 10 comes after week 2, and a module without a week after both. */
export const byWeek = (one: { week: string }, two: { week: string }) =>
  Number(!one.week) - Number(!two.week) || one.week.localeCompare(two.week, undefined, { numeric: true })

interface Turn {
  module: Module
  learner: Learner | undefined
}
/** Left out, a module nobody handed in weighs nothing; counted as 0, it is one not passed. */
function markOf({ module, learner }: Turn, missing: Missing): Mark {
  const counts = Boolean(learner) || missing === 'zero'
  const earned = learner ? shareOf(learner) : 0
  const lost: Status = earned ? 'partial' : 'fail'
  return {
    key: module.key,
    status: !counts ? 'na' : learner?.passed ? 'pass' : lost,
    share: earned / FULL,
    earned,
    marks: counts ? FULL : 0,
    detail: learner?.needs.join('; ') ?? '',
  }
}

const isOpen = (mark: Mark | undefined) => mark?.status === 'partial' || mark?.status === 'fail'

const together = (lists: readonly (readonly Built[])[]): Built[] => {
  const all = new Map<string, Built>()
  for (const one of lists.flat()) {
    const held = all.get(one.key)
    all.set(one.key, held ? { ...one, count: held.count + one.count, files: [...held.files, ...one.files] } : one)
  }
  return [...all.values()]
}
const both = (lists: readonly (readonly string[])[]) => [...new Set(lists.flat())]
const usesOf = (learners: readonly Learner[]): Pick<Learner, 'uses' | 'proofs'> => {
  const found = learners.flatMap(learner => learner.uses ?? [])
  if (!found.length) return {}
  return {
    uses: {
      assistant: both(found.map(one => one.assistant)),
      method: both(found.map(one => one.method)),
      model: both(found.map(one => one.model)),
      language: both(found.map(one => one.language)),
    },
    proofs: Object.assign({}, ...learners.map(learner => learner.proofs)) as Record<string, Shown>,
  }
}

/** Of the checks only the tests are shown apart from their marks. */
function testsOf(turns: readonly Turn[]): Record<string, Check> {
  const items = turns.flatMap(({ module, learner }) =>
    (learner?.checks.test?.items ?? []).map(part => ({ ...part, key: keyOf(part), name: `${module.title}: ${part.name ?? keyOf(part)}` })),
  )
  if (!items.length) return {}
  return { test: { status: items.every(part => part.status === 'pass') ? 'pass' : 'partial', detail: '', items } }
}

/** One person over all modules. Their newest work gives the repo, the picture and the page a click opens. */
function personIn(turns: Turn[], missing: Missing, bands: Module['scoring']['bands'], { translate }: Words): Learner | undefined {
  const held = turns.flatMap(({ learner }) => learner ?? [])
  const newest = held.at(-1)
  if (!newest) return undefined
  const marks = turns.map(turn => markOf(turn, missing))
  const [earned, total] = (['earned', 'marks'] as const).map(part => marks.reduce((sum, mark) => sum + mark[part], 0)) as [number, number]
  const percent = total === FULL ? newest.percent : percentOf(earned, total)
  const open = turns.filter((_, index) => isOpen(marks[index])).map(({ module }) => module.title)
  return {
    ...newest,
    project: translate('modules.held', { a: held.length, b: turns.length }),
    level: '',
    stacks: held.flatMap(one => one.stacks),
    passed: !open.length,
    needs: open,
    should: [],
    earned,
    total,
    percent,
    band: bands.find(band => percent >= band.min)?.title ?? '',
    marks,
    checks: testsOf(turns),
    quality_parts: {},
    built: together(held.map(one => one.built ?? [])),
    ...usesOf(held),
  }
}

/** Nothing while a single module has results: together they would only say the same again. Oldest module first. */
export function joined(modules: readonly Module[], missing: Missing, words: Words): Module | undefined {
  const { translate } = words
  const order = modules.filter(module => module.learners.length).sort(byWeek)
  const [first] = order
  if (!first || order.length < 2) return undefined
  const people = [...new Set(order.flatMap(module => module.learners.map(personOf)))]
  const bands = bandsOf(first)
  const learners = people.flatMap(person => {
    const turns = order.map(module => ({ module, learner: module.learners.find(one => personOf(one) === person) }))
    return personIn(turns, missing, bands, words) ?? []
  })
  return {
    key: EVERY,
    title: translate('modules.all'),
    week: '',
    active: false,
    projects: {},
    levels: {},
    scoring: {
      ...first.scoring,
      statuses: { ...first.scoring.statuses, na: { ...first.scoring.statuses.na, title: translate('module.none') } },
      categories: { [EVERY]: { title: translate('modules'), required: true, tone: 'blue' } },
      items: order.map(({ key, title }) => ({ key, title, check: key, category: EVERY, marks: FULL })),
    },
    updated: order.reduce((latest, { updated }) => (updated > latest ? updated : latest), ''),
    run: first.run,
    learners,
    tools: first.tools ?? [],
    models: first.models ?? {},
  }
}

/** What somebody still has to earn to pass: in the module on screen, or in each one not passed where all of them are one. */
export function leftIn(module: Module, modules: readonly Module[], learner: Learner, missing: Missing): number {
  if (!isJoined(module)) return leftToPass(module, learner)
  return modules
    .filter(one => one.learners.length)
    .map(one => ({ one, inside: one.learners.find(other => personOf(other) === personOf(learner)) }))
    .filter(({ inside }) => (inside ? !inside.passed : missing === 'zero'))
    .reduce((sum, { one, inside }) => sum + leftToPass(one, inside), 0)
}

/** One person's result in every module they handed in. */
export const elsewhere = (modules: readonly Module[], learner: Learner) =>
  [...modules].sort(byWeek).flatMap(module => {
    const found = module.learners.find(one => personOf(one) === personOf(learner))
    return found ? [{ module, learner: found }] : []
  })
