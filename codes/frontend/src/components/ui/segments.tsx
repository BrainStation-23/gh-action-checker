import { startTransition, useOptimistic, type KeyboardEvent } from 'react'
import { Icon } from '@/components/ui/icon'
import { Drop } from '@/components/ui/strip'
import { isTheirs, useMiddle } from '@/lib/dom'
import { useGlass } from '@/lib/glass'
import { pick } from '@/lib/router'
import { useWords } from '@/lib/words'

export interface Choice<Value extends string> {
  value: Value
  label: string
  icon: string
  /** how many it would show */
  amount?: number
}

const STEPS: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

/** One choice out of a few, side by side: a radio group, so the arrows move it. */
export function Segments<Value extends string>({
  label,
  options,
  value: kept,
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
  /* the track answers the press at once; what the choice changes on the page follows when it is ready */
  const [value, setValue] = useOptimistic(kept)
  const choose = (next: Value) => {
    startTransition(() => {
      setValue(next)
      pick(() => {
        onPick(next)
      })
    })
  }
  const track = useMiddle<HTMLDivElement>(value)
  const { digits } = useWords()
  const enough = options.length > 1
  const glass = useGlass(track, enough && !options.some(option => option.icon.startsWith('/')))
  if (!enough) return null
  const chosen = Math.max(
    0,
    options.findIndex(option => option.value === value),
  )
  const onKey = (event: KeyboardEvent) => {
    if (isTheirs(event)) return
    const step = STEPS[event.key]
    const next = step && options[(chosen + step + options.length) % options.length]
    if (!next) return
    event.preventDefault()
    choose(next.value)
    track.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(next.value)}"]`)?.focus()
  }
  return (
    <div
      className={`seg ${bare ? 'bare' : ''}`}
      ref={track}
      role="radiogroup"
      aria-label={label}
      data-glass-host={glass ? '' : undefined}
      onKeyDown={onKey}
    >
      {glass && <glass.Lens value={value} orientation="horizontal" />}
      {options.map((option, index) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={index === chosen ? 0 : -1}
          data-value={option.value}
          data-testid={`${testid}-${option.value}`}
          aria-label={bare ? option.label : undefined}
          data-tip={bare ? option.label : undefined}
          onClick={() => {
            choose(option.value)
          }}
        >
          <Drop glass={glass} isOn={option.value === value} />
          <Icon name={option.icon} />
          {!bare && <span>{option.label}</span>}
          {option.amount !== undefined && <small>{digits(option.amount)}</small>}
        </button>
      ))}
    </div>
  )
}
