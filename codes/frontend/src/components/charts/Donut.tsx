// Shares of a whole as a ring, with the list that names them beside it.
import type { Amount } from '@/components/charts/types'

interface DonutProps {
  parts: readonly Amount[]
  center: string
  unit: string
  /** a part's amount and its share, as text */
  amount: (value: number) => string
  share: (part: number) => string
}
const GAP = 0.022

export function Donut({ parts, center, unit, amount, share }: DonutProps) {
  const list = parts.filter(part => part.value > 0)
  const total = list.reduce((sum, part) => sum + part.value, 0)
  const gap = list.length > 1 ? GAP : 0
  let from = 0
  return (
    <div className="donut">
      <div className="ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          {list.map(part => {
            const size = part.value / total
            const start = from
            from += size
            return (
              <circle
                key={part.key}
                cx="60"
                cy="60"
                r="52"
                pathLength="1"
                stroke={part.hue}
                strokeDasharray={`${Math.max(0.001, size - gap)} 1`}
                strokeDashoffset={-start - gap / 2}
                data-tip={`${part.label}: ${amount(part.value)}, ${share(size)}`}
              />
            )
          })}
        </svg>
        <p>
          <b className="figure">{center}</b>
          <small>{unit}</small>
        </p>
      </div>
      <ul>
        {list.map(part => (
          <li key={part.key}>
            <i style={{ '--b': part.hue }} />
            <span>{part.label}</span>
            <b>{amount(part.value)}</b>
            <small>{share(part.value / total)}</small>
          </li>
        ))}
      </ul>
    </div>
  )
}
