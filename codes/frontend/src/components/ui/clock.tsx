// A time of day on two dials. A dial turns under the finger or the wheel and rests on a number; the arrow keys and typed
// digits turn it too.
import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { calm } from '@/lib/dom'
import { useWords } from '@/lib/words'

const ROW = 30
const HOURS = 24
const MINUTES = 60
const TYPED_MS = 900
const TURNS: Readonly<Record<string, number>> = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 }
const two = (value: number) => String(value).padStart(2, '0')

interface DialProps {
  label: string
  value: number
  count: number
  disabled: boolean
  testid: string
  onPick: (value: number) => void
}
function Dial({ label, value, count, disabled, testid, onPick }: DialProps) {
  const { digits } = useWords()
  const box = useRef<HTMLDivElement>(null)
  /* where a key or a new value sends the dial; what it passes on the way there is not a choice */
  const goal = useRef<number | null>(null)
  const seen = useRef<number | null>(null)
  const typed = useRef({ text: '', at: 0 })
  useLayoutEffect(() => {
    const node = box.current
    if (!node || seen.current === value) return
    const first = seen.current === null
    seen.current = value
    goal.current = value * ROW
    node.scrollTo({ top: value * ROW, behavior: first || calm() ? 'instant' : 'smooth' })
  }, [value])
  const settle = () => {
    const top = box.current?.scrollTop ?? 0
    if (goal.current !== null) {
      if (Math.abs(top - goal.current) < 2) goal.current = null
      return
    }
    const now = Math.min(count - 1, Math.max(0, Math.round(top / ROW)))
    if (now === seen.current) return
    seen.current = now
    onPick(now)
  }
  const free = () => {
    goal.current = null
  }
  const press = (event: KeyboardEvent) => {
    const turn = TURNS[event.key]
    if (turn) {
      event.preventDefault()
      onPick((value + turn + count) % count)
      return
    }
    if (!/^\d$/.test(event.key)) return
    const { text, at: typedAt } = typed.current
    const both = Date.now() - typedAt < TYPED_MS ? (text + event.key).slice(-2) : event.key
    const next = Number(both) < count ? both : event.key
    typed.current = { text: next, at: Date.now() }
    onPick(Number(next))
  }
  return (
    <div
      ref={box}
      className="dial"
      role="spinbutton"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      aria-valuetext={two(value)}
      aria-disabled={disabled || undefined}
      data-testid={testid}
      onScroll={settle}
      onWheel={free}
      onPointerDown={free}
      onKeyDown={press}
    >
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          aria-hidden="true"
          data-on={index === value || undefined}
          onClick={() => {
            onPick(index)
          }}
        >
          {digits(two(index))}
        </span>
      ))}
    </div>
  )
}

interface ClockProps {
  label: string
  /** HH:MM */
  time: string
  disabled?: boolean
  testid: string
  onPick: (time: string) => void
}
export function Clock({ label, time, disabled = false, testid, onPick }: ClockProps) {
  const { translate } = useWords()
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  const shared = { disabled }
  return (
    <div className="clock" role="group" aria-label={label} data-off={disabled || undefined}>
      <Dial
        {...shared}
        label={translate('cal.hour')}
        value={hour}
        count={HOURS}
        testid={`${testid}-hour`}
        onPick={next => {
          onPick(`${two(next)}:${two(minute)}`)
        }}
      />
      <i aria-hidden="true">:</i>
      <Dial
        {...shared}
        label={translate('cal.minute')}
        value={minute}
        count={MINUTES}
        testid={`${testid}-minute`}
        onPick={next => {
          onPick(`${two(hour)}:${two(next)}`)
        }}
      />
    </div>
  )
}
