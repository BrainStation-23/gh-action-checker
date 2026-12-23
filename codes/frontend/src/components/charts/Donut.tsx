// Shares of a whole as a ring, with the list that names them beside it.
import { RingParts } from '@/components/charts/RingParts'
import type { Amount } from '@/components/charts/types'
import { Rolling } from '@/components/ui/rolling'

interface DonutProps {
  parts: readonly Amount[]
  center: string
  unit: string
  /** a part's amount and its share, as text */
  amount: (value: number) => string
  share: (part: number) => string
}

/** A figure longer than this needs smaller type to stay clear of the ring. */
const SHORT = 6

export function Donut({ parts, center, unit, amount, share }: DonutProps) {
  const list = parts.filter(part => part.value > 0)
  const total = list.reduce((sum, part) => sum + part.value, 0)
  return (
    <div className="donut">
      <RingParts
        parts={list.map(part => {
          const size = part.value / total
          return {
            key: part.key,
            share: size,
            hue: part.hue,
            card: { title: part.label, value: share(size), note: `${amount(part.value)} ${unit}` },
          }
        })}
      >
        <b className="figure" data-long={center.length > SHORT || undefined}>
          <Rolling text={center} />
        </b>
        <small>{unit}</small>
      </RingParts>
      <ul>
        {list.map(part => (
          <li key={part.key}>
            <i style={{ '--b': part.hue }} />
            <span>{part.label}</span>
            <b>
              <Rolling text={amount(part.value)} />
            </b>
            <small>
              <Rolling text={share(part.value / total)} />
            </small>
          </li>
        ))}
      </ul>
    </div>
  )
}
