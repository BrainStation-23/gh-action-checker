// How the runs came out, side by side: one of them, or all.
import { Segments } from '@/components/ui/segments'
import { RUN_ICON, RUN_RESULTS } from '@/lib/enums'
import { useWords } from '@/lib/words'
import { countBy, type RunItem } from '@/modules/runs/lib/list'

interface ResultsProps {
  items: readonly RunItem[]
  value: string
  from: string
  onSet: (changes: { result: string | null }) => void
}
export function Results({ items, value, from, onSet }: ResultsProps) {
  const { translate } = useWords()
  const counted = RUN_RESULTS.values.map(result => ({ result, count: countBy(items, result) }))
  return (
    <Segments
      label={translate('result')}
      testid={`${from}-result`}
      value={value}
      onPick={result => {
        onSet({ result: result === 'all' ? null : result })
      }}
      options={[
        { value: 'all', label: translate('show.all'), icon: 'all', amount: items.length },
        ...counted
          .filter(({ result, count }) => count || result === value)
          .map(({ result, count }) => ({ value: result, label: translate(`gh.result.${result}`), icon: RUN_ICON[result], amount: count })),
      ]}
    />
  )
}
