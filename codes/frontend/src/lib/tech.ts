// What a repo is built with: the stacks that were checked first, then what its files show.
import type { Built, Learner, Look, Module, Results, Site, TechAnswer, TechEntry } from '@/lib/dto'
import { TECH_KIND, type TechKind } from '@/lib/enums.generated'

export interface TechLook extends TechEntry {
  key: string
}
/** One that came after the page was opened is shown by its key until the page is asked for again. */
export const techLook = (site: Site, key: string): TechLook => ({
  key,
  ...(site.tech[key] ?? { name: key, also: key, kind: 'framework', icon: 'cube' }),
})
export const languageLook = (site: Site, name: string): Look => site.languages[name] ?? { name, icon: 'code' }

/** The saved results with what each repo's files show put beside them. */
export const withBuilt = ({ modules }: Results, tech: TechAnswer | null): Module[] =>
  modules.map(module => ({
    ...module,
    tools: tech?.tools ?? [],
    learners: module.learners.map(learner => {
      const uses = tech?.uses[learner.id]
      return { ...learner, built: tech?.learners[learner.id] ?? [], ...(uses && { uses }) }
    }),
  }))

export const builtKeys = (learner: Learner): string[] => [
  ...new Set([...learner.stacks.map(part => part.stack), ...(learner.built ?? []).map(one => one.key)]),
]

export interface TechGroup {
  kind: TechKind
  list: TechLook[]
}
export function techGroups(site: Site, keys: Iterable<string>): TechGroup[] {
  const looks = [...new Set(keys)].map(key => techLook(site, key))
  return TECH_KIND.map(kind => ({
    kind,
    list: looks.filter(look => look.kind === kind).sort((one, two) => one.name.localeCompare(two.name)),
  })).filter(group => group.list.length)
}

export const proofOf = (learner: Learner, key: string): Built | undefined => learner.built?.find(one => one.key === key)
