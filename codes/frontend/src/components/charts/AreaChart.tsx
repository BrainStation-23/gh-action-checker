// One amount over time as a line with its area. Each point has a full-height strip, so the pointer never has to hit the line.
import { useId } from 'react'
import { Counted } from '@/components/charts/Counted'
import { DrawnLine } from '@/components/charts/DrawnLine'
import { callout, type Callout } from '@/lib/callout'
import { roundTop, type Point } from '@/lib/curve'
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

export function AreaChart({ points, label, tick, hue = 'var(--chart-1)' }: AreaChartProps) {
  const [watch, width] = useWidth<HTMLDivElement>()
  const id = useId()
  const top = roundTop(Math.max(...points.map(point => point.value), 1), TICKS)
  const [inner, tall] = [Math.max(1, width - EDGE.left - EDGE.right), HEIGHT - EDGE.top - EDGE.bottom]
  const step = inner / Math.max(1, points.length - 1)
  const x = (at: number) => EDGE.left + (points.length > 1 ? at * step : inner / 2)
  const y = (value: number) => EDGE.top + tall * (1 - value / top)
  const places = points.map((point, at): Point => [x(at), y(point.value)])
  const every = Math.max(1, Math.ceil(LABEL_WIDTH / step))
  const last = points.at(-1)
  return (
    <div ref={watch} className="area-chart" style={{ '--b': hue, height: HEIGHT }}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={`${label}. ${points.at(-1)?.says ?? ''}`}>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={hue} stopOpacity="0.28" />
            <stop offset="1" stopColor={hue} stopOpacity="0" />
          </linearGradient>
          {Array.from({ length: TICKS + 1 }, (_, at) => (top / TICKS) * at).map((value, at) => (
            <g key={at}>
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
          {points.map((point, at) => (
            <g key={point.key} className="point" {...callout({ hue, ...point.card })}>
              {at % every === 0 && (
                <text x={x(at)} y={HEIGHT - 6} textAnchor={at ? 'middle' : 'start'}>
                  {point.label}
                </text>
              )}
              <line className="cross" x1={x(at)} x2={x(at)} y1={EDGE.top} y2={y(0)} />
              <circle cx={x(at)} cy={y(point.value)} r="5" data-point />
              <rect x={x(at) - step / 2} y={EDGE.top} width={step} height={tall} />
            </g>
          ))}
          {last && (
            <text
              className="stands"
              style={{ translate: `${x(points.length - 1) + (points.length > 1 ? 6 : 0)}px ${y(last.value) - ABOVE}px` }}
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
