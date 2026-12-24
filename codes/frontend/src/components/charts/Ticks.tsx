// Even parts of a span as fine upright lines; the tallest wears the colour and is named.
import { Rolling } from '@/components/ui/rolling'
import { callout, type Callout } from '@/lib/callout'
import { peaksOf } from '@/lib/peaks'
import { useWidth } from '@/lib/width'
import type { Veil } from '@/lib/enums.generated'
import { measured } from '@/lib/measured'

export interface Tick {
  key: string | number
  label: string
  value: number
  /** the amount as it is written over its line */
  text: string
  says: string
  card: Callout
}

/** the type of the numbers in rem, as `.ticks b` in styles/graphs.css sets it */
const TEXT = 0.78

export function Ticks({ ticks, label, counts }: { ticks: readonly Tick[]; label: string; counts?: Veil }) {
  const [watch, width] = useWidth<HTMLUListElement>()
  const most = Math.max(1, ...ticks.map(tick => tick.value))
  const written = peaksOf(
    ticks.map(tick => tick.value),
    ticks.map(tick => tick.text),
    width / Math.max(1, ticks.length),
    TEXT,
  )
  return (
    <ul ref={watch} className="ticks" aria-label={label}>
      {ticks.map((tick, index) => (
        <li key={tick.key} {...callout(tick.card)} data-peak={tick.value === most}>
          <span className="sr">{tick.says}</span>
          <i
            data-point
            className={tick.value ? 'pc-tall' : 'none'}
            {...measured({ tall: Math.max(4, (tick.value / most) * 100), i: index })}
          >
            {written.has(index) && (
              <b aria-hidden="true" data-counts={counts}>
                <Rolling text={tick.text} />
              </b>
            )}
          </i>
          <small aria-hidden="true">{tick.label}</small>
        </li>
      ))}
    </ul>
  )
}
