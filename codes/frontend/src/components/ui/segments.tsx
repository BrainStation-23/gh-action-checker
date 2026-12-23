import { Icon } from '@/components/ui/icon'
import { useMiddle } from '@/lib/dom'
import { useWords } from '@/lib/words'

export interface Choice<Value extends string> {
  value: Value
  label: string
  icon: string
  /** how many it would show */
  amount?: number
}

/** One choice out of a few, side by side. */
export function Segments<Value extends string>({
  label,
  options,
  value,
  onPick,
  testid,
  bare = false,
}: {
  label: string
  options: Choice<Value>[]
  value: Value
  onPick: (value: Value) => void
  testid: string
  /** icons alone; the words are in the callout */
  bare?: boolean
}) {
  const track = useMiddle<HTMLDivElement>(value)
  const { digits } = useWords()
  if (options.length < 2) return null
  return (
    <div className={`seg ${bare ? 'bare' : ''}`} ref={track} role="group" aria-label={label}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          data-testid={`${testid}-${option.value}`}
          aria-label={bare ? option.label : undefined}
          data-tip={bare ? option.label : undefined}
          onClick={() => {
            onPick(option.value)
          }}
        >
          <Icon name={option.icon} />
          {!bare && <span>{option.label}</span>}
          {option.amount !== undefined && <small>{digits(option.amount)}</small>}
        </button>
      ))}
    </div>
  )
}
