// The filters every list of repos shares: whose they are, the project, the branch, what they are built with and worked on with.
import { Select } from '@/components/ui/select'
import type { Learner, Module, Tool } from '@/lib/dto'
import { WORK, WORK_ICON, workOptions, type Asked, type WorkKind } from '@/lib/uses'
import { useWords } from '@/lib/words'

interface WorkFiltersProps {
  /** the modules whose people and projects can be picked */
  modules: readonly Module[]
  learners: readonly Learner[]
  tools: readonly Tool[]
  asked: Asked
  kinds?: readonly WorkKind[]
  /** where the filters are, for the names of their buttons */
  from: string
  onSet: (changes: Record<string, string | null>) => void
}
export function WorkFilters({ modules, learners, tools, asked, kinds = WORK, from, onSet }: WorkFiltersProps) {
  const words = useWords()
  return kinds.map(kind => {
    const options = workOptions(words, kind, { modules, learners, tools }, asked)
    if (options.length < 2 && !asked[kind].length) return null
    return (
      <Select
        key={kind}
        multiple
        label={words.translate(`facet.${kind}`)}
        icon={WORK_ICON[kind]}
        value={[...asked[kind]]}
        options={options}
        testid={`${from}-${kind}`}
        onPick={list => {
          onSet({ [kind]: list.join(',') || null })
        }}
      />
    )
  })
}
