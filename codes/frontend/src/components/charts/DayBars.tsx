// Two amounts per day around one line: what came in above it, what went out below. The highest bars say their number.
import { Rolling } from '@/components/ui/rolling'
import { callout, type Callout } from '@/lib/callout'
import { peaksOf } from '@/lib/peaks'
import { useWidth } from '@/lib/width'

export interface DayBar {
  key: string
  label: string
  up: number
  down: number
  /** both as they are written at their bars */
  texts: readonly [up: string, down: string]
  says: string
  card: Callout
}
/** the type of the numbers in rem, as `.day-bars b` in styles/activity.css sets it */
const TEXT = 0.78
/** The part of the height a side keeps even when it has next to nothing. */
const LEAST = 0.22

export function DayBars({ days, label, every }: { days: readonly DayBar[]; label: string; every: number }) {
  const [watch, width] = useWidth<HTMLUListElement>()
  const most = Math.max(1, ...days.map(day => Math.max(day.up, day.down)))
  /* The root keeps a day with a large first import from flattening every other day; both sides share its scale. */
  const root = (value: number) => Math.sqrt(value / most)
  const [above, below] = [
    Math.max(LEAST, root(Math.max(...days.map(day => day.up)))),
    Math.max(LEAST, root(Math.max(...days.map(day => day.down)))),
  ]
  const size = (value: number, side: number) => (value ? `${Math.max(2, (root(value) / side) * 100)}%` : '0')
  const written = [0, 1].map(side =>
    peaksOf(
      days.map(day => (side ? day.down : day.up)),
      days.map(day => day.texts[side] ?? ''),
      width / Math.max(1, days.length),
      TEXT,
    ),
  )
  return (
    <ul ref={watch} className="day-bars" aria-label={label} style={{ '--above': above, '--below': below }}>
      {days.map((day, at) => (
        <li key={day.key} {...callout(day.card)}>
          <span className="sr">{day.says}</span>
          <i data-point className="up" style={{ height: size(day.up, above) }}>
            {written[0]?.has(at) && (
              <b aria-hidden="true">
                <Rolling text={day.texts[0]} />
              </b>
            )}
          </i>
          <i className="down" style={{ height: size(day.down, below) }}>
            {written[1]?.has(at) && (
              <b aria-hidden="true">
                <Rolling text={day.texts[1]} />
              </b>
            )}
          </i>
          <small aria-hidden="true">{at % every === 0 ? day.label : ''}</small>
        </li>
      ))}
    </ul>
  )
}
