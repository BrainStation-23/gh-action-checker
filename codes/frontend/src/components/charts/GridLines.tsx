// The lines across a chart over time, each with its amount on the left. The first is the ground it stands on.
import { Counted } from '@/components/charts/Counted'

interface GridLinesProps {
  /** the amount of the highest line, and how many steps lead to it */
  top: number
  steps: number
  left: number
  right: number
  placeOf: (value: number) => number
  format: (value: number) => string
}
/** how far an amount stands from its line */
const ASIDE = 10

export const GridLines = ({ top, steps, left, right, placeOf, format }: GridLinesProps) =>
  Array.from({ length: steps + 1 }, (_, index) => {
    const value = (top / steps) * index
    const y = placeOf(value)
    return (
      <g key={index}>
        <line className="grid-line" data-base={value === 0 || undefined} x1={left} x2={right} y1={y} y2={y} />
        <text x={left - ASIDE} y={y} dy="0.35em" textAnchor="end">
          <Counted value={value} format={format} />
        </text>
      </g>
    )
  })
