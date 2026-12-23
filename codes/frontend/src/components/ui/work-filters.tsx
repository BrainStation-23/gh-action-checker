// The two filters every list of repos shares: what a repo is built with, and what it is worked on with.
import { Select } from '@/components/ui/select'
import type { Learner, Tool } from '@/lib/dto'
import { stackOptions, toolOptions, type Asked } from '@/lib/uses'
import { useWords } from '@/lib/words'

interface WorkFiltersProps {
  learners: readonly Learner[]
  tools: readonly Tool[]
  asked: Asked
  /** where the filters are, for the names of their buttons */
  from: string
  onSet: (changes: Record<string, string | null>) => void
}
export function WorkFilters({ learners, tools, asked, from, onSet }: WorkFiltersProps) {
  const words = useWords()
  const filters = [
    { name: 'stack', icon: 'cube', options: stackOptions(words, learners) },
    { name: 'uses', icon: 'spark', options: toolOptions(words, learners, tools) },
  ] as const
  return filters.map(({ name, icon, options }) =>
    options.length < 2 && !asked[name].length ? null : (
      <Select
        key={name}
        multiple
        label={words.t(`facet.${name}`)}
        icon={icon}
        value={[...asked[name]]}
        options={options}
        testid={`${from}-${name}`}
        onPick={list => {
          onSet({ [name]: list.join(',') || null })
        }}
      />
    ),
  )
}
