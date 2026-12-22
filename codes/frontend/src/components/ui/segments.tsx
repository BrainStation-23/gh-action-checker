import { Icon } from '@/components/ui/icon'

export interface Choice<Value extends string> {
  value: Value
  label: string
  icon?: string
}

/** One choice out of a few, side by side. */
export function Segments<Value extends string>({
  label,
  options,
  value,
  onPick,
  testid,
}: {
  label: string
  options: Choice<Value>[]
  value: Value
  onPick: (value: Value) => void
  testid: string
}) {
  if (options.length < 2) return null
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          data-testid={`${testid}-${option.value}`}
          onClick={() => {
            onPick(option.value)
          }}
        >
          {option.icon && <Icon name={option.icon} />}
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  )
}
