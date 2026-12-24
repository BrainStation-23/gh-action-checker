// Asking for repos by what they are about: whose they are, the project and the branch that is checked, what they are built
// with, and the AI tools, methods, models and languages they are worked on with.
import { branchKey, branchParts } from '@/lib/branch'
import { offered, sided, type ChoiceField } from '@/lib/filters'
import { groupBy } from '@/lib/group'
import type { Learner, Look, Module, Tool } from '@/lib/dto'
import { USE_KIND, type UseKind } from '@/lib/enums.generated'
import { moduleKeyOf, nameParts, projectName, shortName } from '@/lib/results'
import { projectIcon } from '@/lib/signs'
import { builtKeys, languageLook, techGroups } from '@/lib/tech'
import type { Words } from '@/lib/words'
import type { Option } from '@/components/ui/option'

/** What every list of repos can be narrowed by, under one name in the address of every page. */
export const WORK = ['project', 'branch', 'stack', 'uses'] as const
export const KINDS = ['who', ...WORK] as const
export type WorkKind = (typeof KINDS)[number]
export const WORK_ICON: Readonly<Record<WorkKind, string>> = {
  who: 'people',
  project: 'folder',
  branch: 'branch',
  stack: 'cube',
  uses: 'spark',
}
export type Asked = Readonly<Record<WorkKind, readonly string[]>>
/** Takes every one of these filters out of the address. */
export const ANY_WORK: Readonly<Record<WorkKind, null>> = { who: null, project: null, branch: null, stack: null, uses: null }

const USE_ICON: Readonly<Record<UseKind, string>> = { assistant: 'spark', method: 'it-aidlc', model: 'chip', language: 'code' }

/** Each thing a repo uses as `kind:name`, so one filter can ask for several kinds. */
const usesOf = ({ uses }: Learner): string[] => (uses ? USE_KIND.flatMap(kind => uses[kind].map(name => `${kind}:${name}`)) : [])
/** Every module has a project-1, so a project is told with its module. */
export const projectKey = ({ id, project }: Pick<Learner, 'id' | 'project'>): string => `${moduleKeyOf(id)}/${project}`

const VALUES: Readonly<Record<WorkKind, (learner: Learner) => string[]>> = {
  who: learner => [learner.id],
  /* a link from before has the project alone */
  project: learner => [projectKey(learner), learner.project],
  branch: learner => [branchKey(learner.branch)],
  stack: builtKeys,
  uses: usesOf,
}
export const workValues = (learner: Learner, kind: WorkKind): string[] => VALUES[kind](learner)

const kindOf = (value: string) => (value.includes(':') ? (value.split(':', 1)[0] ?? '') : '')
/** Values of one kind widen what fits; another kind narrows it, and so does a value that is left out. */
export const fits = (has: readonly string[], asked: readonly string[], kind = kindOf): boolean =>
  !sided(asked, true).some(value => has.includes(value)) &&
  [...groupBy(sided(asked, false), kind).values()].every(group => group.some(value => has.includes(value)))

export function askedOf(query: URLSearchParams): Asked {
  const list = (kind: WorkKind) => (query.get(kind) ?? '').split(',').filter(Boolean)
  return { who: list('who'), project: list('project'), branch: list('branch'), stack: list('stack'), uses: list('uses') }
}
export const isAsked = (learner: Learner, asked: Asked): boolean => KINDS.every(kind => fits(workValues(learner, kind), asked[kind]))

interface Pool {
  modules: readonly Module[]
  learners: readonly Learner[]
  tools: readonly Tool[]
  models: Readonly<Record<string, Look>>
}
/** Each value with how many have it, the most used first. */
const ranked = (values: readonly string[]) => [...groupBy(values, value => value)].toSorted(([, one], [, two]) => two.length - one.length)
const underModule = ({ modules }: Pool, { title }: Module) => (modules.length > 1 ? { group: title } : {})

/** Each person once: somebody may have work in several modules. */
const facesOf = (learners: readonly Learner[]) =>
  [...groupBy(learners, learner => learner.name)].flatMap(([, [one]]) => (one ? [{ name: one.name, repo: one.repo }] : []))
/** Who has a value, for an option that is not a person itself. */
export const peopleOf = (learners: readonly Learner[]): Pick<Option, 'people'> => (learners.length ? { people: facesOf(learners) } : {})
/** A branch says little by its name: everybody can have a `main`. So it comes with whose it is, and in which module. */
export function branchOption(name: string, whose: readonly Learner[], { modules, learners }: Pick<Pool, 'modules' | 'learners'>): Option {
  const people = facesOf(whose)
  const [only] = people
  const [, own] = branchParts(name)
  const inside = modules.length > 1 ? modules.filter(({ key }) => whose.some(({ id }) => moduleKeyOf(id) === key)) : []
  return {
    value: branchKey(name),
    label: name,
    tells: 'branch',
    short: only && people.length === 1 ? `${shortName(only.name, learners)} · ${own}` : own,
    icon: 'branch',
    ...(people.length > 0 && { people }),
    ...(inside.length > 0 && { note: inside.map(({ title }) => title).join(', ') }),
  }
}

const OPTIONS: Readonly<Record<WorkKind, (words: Words, pool: Pool) => Option[]>> = {
  who: (words, pool) =>
    pool.modules.flatMap(module =>
      module.learners.map(({ id, name, repo, project }) => ({
        value: id,
        label: nameParts(name).name,
        face: { name, repo },
        note: projectName(words, module, project),
        ...underModule(pool, module),
      })),
    ),
  project: (words, pool) =>
    pool.modules.flatMap(module =>
      Object.keys(module.projects).map((key, index) => ({
        value: `${module.key}/${key}`,
        label: projectName(words, module, key),
        icon: projectIcon(index),
        ...peopleOf(module.learners.filter(({ project }) => project === key)),
        ...underModule(pool, module),
      })),
    ),
  branch: (_, pool) =>
    [...groupBy(pool.learners, learner => learner.branch)]
      .filter(([name]) => name)
      .toSorted(([, one], [, two]) => two.length - one.length)
      .map(([name, whose]) => branchOption(name, whose, pool)),
  stack: ({ site, translate }, { learners }) =>
    techGroups(site, [...new Set(learners.flatMap(builtKeys))]).flatMap(({ kind, list }) =>
      list.map(({ key, name, icon }) => ({ value: key, label: name, icon, group: translate(`tech.${kind}`) })),
    ),
  uses({ site, translate }, { learners, tools, models }) {
    const all = ranked(learners.flatMap(usesOf))
    return USE_KIND.flatMap(kind =>
      all
        .filter(([value]) => kindOf(value) === kind)
        .map(([value]) => {
          const name = value.slice(kind.length + 1)
          const look = kind === 'language' ? languageLook(site, name) : tools.find(one => one.key === name)
          const icon = look?.icon ?? models[name]?.icon ?? USE_ICON[kind]
          return { value, label: look?.name ?? name, icon, group: translate(`uses.${kind}`) }
        }),
    )
  },
}

/** The options any row has, each counted among the rows the other filters leave: one that none of them has stays, at 0. */
export function countedIn<Row>(
  options: readonly Option[],
  all: readonly Row[],
  left: readonly Row[],
  valuesOf: (row: Row) => readonly string[],
): Option[] {
  const held = new Set(all.flatMap(valuesOf))
  const counts = new Map<string, number>()
  for (const value of left.flatMap(row => [...new Set(valuesOf(row))])) counts.set(value, (counts.get(value) ?? 0) + 1)
  return options.filter(({ value }) => held.has(value)).map(option => ({ ...option, count: counts.get(option.value) ?? 0 }))
}
/** Every option of a kind, not counted yet. */
export const workChoices = (words: Words, kind: WorkKind, pool: Pool): Option[] => OPTIONS[kind](words, pool)
function workOptions(words: Words, kind: WorkKind, pool: Pool, asked: Asked): Option[] {
  const { learners } = pool
  const left = learners.filter(learner => isAsked(learner, { ...asked, [kind]: [] }))
  const options = countedIn(workChoices(words, kind, pool), learners, left, learner => workValues(learner, kind))
  /* a person is one, so only a 0 says something */
  return kind === 'who' ? options.map(({ count, ...option }) => (count ? option : { ...option, count: 0 })) : options
}

/** The filters every list of repos shares: whose they are, the project, the branch, what they are built and worked on with. */
export const workFields = (words: Words, kinds: readonly WorkKind[], pool: Pool, asked: Asked): ChoiceField[] =>
  offered(
    kinds.map(kind => ({
      key: kind,
      label: words.translate(`facet.${kind}`),
      icon: WORK_ICON[kind],
      options: workOptions(words, kind, pool, asked),
      picked: asked[kind],
    })),
  )
