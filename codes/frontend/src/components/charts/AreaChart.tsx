// One amount over time as a line with its area. Each point has a full-height strip, so the pointer never has to hit the line.
import { useId } from 'react'
import { Counted } from '@/components/charts/Counted'
import { DrawnLine } from '@/components/charts/DrawnLine'
import { callout, type Callout } from '@/lib/callout'
import { roundTop, type Point } from '@/lib/curve'
import { measured } from '@/lib/measured'
import { useWidth } from '@/lib/width'

export interface AreaPoint {
  key: string
  label: string
  value: number
  says: string
  card: Callout
}
interface AreaChartProps {
  points: readonly AreaPoint[]
  label: string
  /** a tick on the side, as text */
  tick: (value: number) => string
  hue?: string
}
const HEIGHT = 236
const EDGE = { top: 26, right: 12, bottom: 26, left: 48 }
const TICKS = 3
const LABEL_WIDTH = 74
/** how far the last amount stands above its point */
const ABOVE = 13

export function AreaChart({ points, label, tick, hue = 'hue-chart-1' }: AreaChartProps) {
  const [watch, width] = useWidth<HTMLDivElement>()
  const id = useId()
  const top = roundTop(Math.max(...points.map(point => point.value), 1), TICKS)
  const [inner, tall] = [Math.max(1, width - EDGE.left - EDGE.right), HEIGHT - EDGE.top - EDGE.bottom]
  const step = inner / Math.max(1, points.length - 1)
  const x = (index: number) => EDGE.left + (points.length > 1 ? index * step : inner / 2)
  const y = (value: number) => EDGE.top + tall * (1 - value / top)
  const places = points.map((point, index): Point => [x(index), y(point.value)])
  const every = Math.max(1, Math.ceil(LABEL_WIDTH / step))
  const last = points.at(-1)
  return (
    <div ref={watch} className={`area-chart ${hue} px-tall`} {...measured({ tall: HEIGHT })}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={`${label}. ${points.at(-1)?.says ?? ''}`}>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" className="hued" stopOpacity="0.28" />
            <stop offset="1" className="hued" stopOpacity="0" />
          </linearGradient>
          {Array.from({ length: TICKS + 1 }, (_, index) => (top / TICKS) * index).map((value, index) => (
            <g key={index}>
              <line
                className="grid-line"
                data-base={value === 0 || undefined}
                x1={EDGE.left}
                x2={width - EDGE.right}
                y1={y(value)}
                y2={y(value)}
              />
              <text x={EDGE.left - 10} y={y(value)} dy="0.35em" textAnchor="end">
                <Counted value={value} format={tick} />
              </text>
            </g>
          ))}
          <g className="drawn">
            <DrawnLine keys={points.map(point => point.key)} points={places} base={y(0)} width={width} under={{ fill: `url(#${id})` }} />
          </g>
          {points.map((point, index) => (
            <g key={point.key} className="point" {...callout({ hue, ...point.card })}>
              {index % every === 0 && (
                <text x={x(index)} y={HEIGHT - 6} textAnchor={index ? 'middle' : 'start'}>
                  {point.label}
                </text>
              )}
              <line className="cross" x1={x(index)} x2={x(index)} y1={EDGE.top} y2={y(0)} />
              <circle cx={x(index)} cy={y(point.value)} r="5" data-point />
              <rect x={x(index) - step / 2} y={EDGE.top} width={step} height={tall} />
            </g>
          ))}
          {last && (
            <text
              className="stands px-at"
              {...measured({ x: x(points.length - 1) + (points.length > 1 ? 6 : 0), y: y(last.value) - ABOVE })}
              textAnchor={points.length > 1 ? 'end' : 'middle'}
            >
              <Counted value={last.value} format={tick} />
            </text>
          )}
        </svg>
      )}
    </div>
  )
}
