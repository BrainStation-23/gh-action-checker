// What a list of runs can be narrowed by. Each choice says how many runs it would leave with the other filters as they are.
import { DateRange } from '@/components/ui/date-range'
import type { Option } from '@/components/ui/option'
import type { Look, Module, Tool } from '@/lib/dto'
import { offered, type ChoiceField } from '@/lib/filters'
import { groupBy } from '@/lib/group'
import { nameParts, projectName } from '@/lib/results'
import { CHECKER, useEventName } from '@/lib/runs'
import { branchOption, countedIn, workChoices } from '@/lib/uses'
import { useWords, type Words } from '@/lib/words'
import {
  daysOf,
  FILTER_ICON,
  isWanted,
  OF_ONE_MODULE,
  poolOf,
  signOf,
  valuesOf,
  type Filter,
  type RunItem,
  type Wanted,
} from '@/modules/runs/lib/list'

interface RunFiltersProps {
  items: readonly RunItem[]
  modules: readonly Module[]
  tools: readonly Tool[]
  models: Readonly<Record<string, Look>>
  wanted: Wanted
  filters: readonly Filter[]
  /** where the filters are, for the names of their buttons */
  from: string
  onSet: (changes: Record<string, string | null>) => void
}

/** The branches that ran, the busiest first, each with the people whose repos have it. */
const branchesOf = ({ translate }: Words, pool: readonly RunItem[], modules: readonly Module[]): Option[] =>
  [...groupBy(pool, ({ run }) => run.branch)]
    .filter(([name]) => name)
    .toSorted(([, one], [, two]) => two.length - one.length)
    .map(([name, items]) => {
      const whose = [...new Set(items.flatMap(({ learner }) => learner ?? []))]
      const option = branchOption(name, whose, { modules, learners: modules.flatMap(({ learners }) => learners) })
      /* the checker runs on its own branch, which can have the name of somebody's */
      return items.some(({ learner }) => !learner)
        ? { ...option, note: [option.note, translate('run.own')].filter(Boolean).join(', ') }
        : option
    })

function choicesOf(
  words: Words,
  filter: Filter,
  pool: readonly RunItem[],
  props: Pick<RunFiltersProps, 'modules' | 'tools' | 'models'>,
  eventName: (event: string) => string,
): Option[] {
  const { modules, tools, models } = props
  const own: Option = { value: CHECKER, label: words.translate('run.own'), icon: words.site.host.runsIcon }
  switch (filter) {
    case 'module':
      return modules.length > 1 ? [own, ...modules.map(({ key, title }) => ({ value: key, label: title, icon: signOf(key, filter) }))] : []
    case 'repo':
      return [
        own,
        ...modules.flatMap(module =>
          module.learners.map(({ id, name, repo, project }) => ({
            value: id,
            label: nameParts(name).name,
            face: { name, repo },
            note: projectName(words, module, project),
            ...(modules.length > 1 && { group: module.title }),
          })),
        ),
      ]
    case 'project':
    case 'stack':
    case 'uses':
      return workChoices(words, filter, { modules, learners: modules.flatMap(module => module.learners), tools, models })
    default:
      /* on the page of one repo there is nobody to tell apart */
      if (filter === 'branch' && modules.length) return branchesOf(words, pool, modules)
      return [...groupBy(pool, item => valuesOf(item, filter)[0] ?? '')]
        .filter(([value]) => value)
        .toSorted(([, one], [, two]) => two.length - one.length)
        .map(([value]) => ({ value, label: filter === 'event' ? eventName(value) : value, icon: signOf(value, filter) }))
  }
}

export function useRunFields(props: Omit<RunFiltersProps, 'from' | 'onSet'>): ChoiceField[] {
  const { items, wanted, filters } = props
  const words = useWords()
  const eventName = useEventName()
  return offered(
    filters.map(filter => {
      const pool = poolOf(items, filter, wanted)
      const left = pool.filter(item => isWanted(item, wanted, filter))
      return {
        key: filter,
        label: words.translate(`run.${filter}`),
        icon: FILTER_ICON[filter],
        options: countedIn(choicesOf(words, filter, pool, props, eventName), pool, left, item => valuesOf(item, filter)),
        picked: wanted.picked[filter],
      }
    }),
  )
}

/** What a pick changes in the address: another module drops what belongs to the one before. */
export const runChange = (filter: string, values: readonly string[]) => ({
  ...(filter === 'module' && OF_ONE_MODULE),
  [filter]: values.join(',') || null,
})

export function RunDays({ items, wanted, from, onSet }: Pick<RunFiltersProps, 'items' | 'wanted' | 'from' | 'onSet'>) {
  const days = daysOf(items)
  if (days.length < 2) return null
  return (
    <DateRange
      testid={`${from}-range`}
      range={wanted.range}
      counts={new Map(days.map(({ day, counts }) => [day, Object.values(counts).reduce((sum, count) => sum + count, 0)]))}
      onPick={({ from: first, to: last }) => {
        onSet({ from: first || null, to: last || null })
      }}
    />
  )
}
