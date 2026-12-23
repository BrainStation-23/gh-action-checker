// What a list of runs can be narrowed by. Each choice says how many runs it would leave with the other filters as they are.
import { DateRange } from '@/components/ui/date-range'
import { Select, type Option } from '@/components/ui/select'
import type { Module, Tool } from '@/lib/dto'
import { groupBy } from '@/lib/group'
import { nameParts, projectName } from '@/lib/results'
import { CHECKER } from '@/lib/runs'
import { branchOption, countedIn, workChoices } from '@/lib/uses'
import { useWords, type Words } from '@/lib/words'
import { useEventName } from '@/modules/runs/components/RunRows'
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
  wanted: Wanted
  filters: readonly Filter[]
  /** where the filters are, for the names of their buttons */
  from: string
  onSet: (changes: Record<string, string | null>) => void
}

/** The branches that ran, the busiest first, each with the people whose repos have it. */
const branchesOf = ({ t }: Words, pool: readonly RunItem[], modules: readonly Module[]): Option[] =>
  [...groupBy(pool, ({ run }) => run.branch)]
    .filter(([name]) => name)
    .toSorted(([, one], [, two]) => two.length - one.length)
    .map(([name, items]) => {
      const whose = [...new Set(items.flatMap(({ learner }) => learner ?? []))]
      const option = branchOption(name, whose, { modules, learners: modules.flatMap(({ learners }) => learners) })
      /* the checker runs on its own branch, which can have the name of somebody's */
      return items.some(({ learner }) => !learner) ? { ...option, note: [option.note, t('run.own')].filter(Boolean).join(', ') } : option
    })

function choicesOf(
  words: Words,
  filter: Filter,
  pool: readonly RunItem[],
  props: RunFiltersProps,
  eventName: (event: string) => string,
): Option[] {
  const { modules, tools } = props
  const own: Option = { value: CHECKER, label: words.t('run.own'), icon: words.site.host.runsIcon }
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
      return workChoices(words, filter, { modules, learners: modules.flatMap(module => module.learners), tools })
    default:
      /* on the page of one repo there is nobody to tell apart */
      if (filter === 'branch' && modules.length) return branchesOf(words, pool, modules)
      return [...groupBy(pool, item => valuesOf(item, filter)[0] ?? '')]
        .filter(([value]) => value)
        .toSorted(([, one], [, two]) => two.length - one.length)
        .map(([value]) => ({ value, label: filter === 'event' ? eventName(value) : value, icon: signOf(value, filter) }))
  }
}

export function RunFilters(props: RunFiltersProps) {
  const { items, wanted, filters, from, onSet } = props
  const words = useWords()
  const eventName = useEventName()
  const days = daysOf(items)
  return (
    <>
      {filters.map(filter => {
        const pool = poolOf(items, filter, wanted)
        const left = pool.filter(item => isWanted(item, wanted, filter))
        const options = countedIn(choicesOf(words, filter, pool, props, eventName), pool, left, item => valuesOf(item, filter))
        if (options.length < 2 && !wanted.picked[filter].length) return null
        return (
          <Select
            key={filter}
            multiple
            label={words.t(`run.${filter}`)}
            icon={FILTER_ICON[filter]}
            options={options}
            value={[...wanted.picked[filter]]}
            testid={`${from}-${filter}`}
            onPick={value => {
              onSet({ ...(filter === 'module' && OF_ONE_MODULE), [filter]: value.join(',') || null })
            }}
          />
        )
      })}
      {days.length > 1 && (
        <DateRange
          testid={`${from}-range`}
          range={wanted.range}
          counts={new Map(days.map(({ day, counts }) => [day, Object.values(counts).reduce((sum, count) => sum + count, 0)]))}
          onPick={({ from: first, to: last }) => {
            onSet({ from: first || null, to: last || null })
          }}
        />
      )}
    </>
  )
}
