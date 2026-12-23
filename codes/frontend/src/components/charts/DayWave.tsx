// An amount for each day as one soft wave. The highest days say their number, and each day has a full-height strip to point at.
import { useId } from 'react'
import { DrawnLine } from '@/components/charts/DrawnLine'
import { callout, type Callout } from '@/lib/callout'
import type { Point } from '@/lib/curve'
import { peaksOf } from '@/lib/peaks'
import { warm } from '@/lib/warmth'
import { useWidth } from '@/lib/width'

export interface WaveDay {
  key: string
  label: string
  value: number
  text: string
  card: Callout
}
const [HEIGHT, ABOVE, BELOW, SIDE] = [176, 30, 26, 18]
/** the numbers in rem, as `.day-wave b` in styles/graphs.css sets them */
const TEXT = 0.94
const STOPS = [0, 0.35, 0.7, 1]

export function DayWave({ days, label }: { days: readonly WaveDay[]; label: string }) {
  const [watch, width] = useWidth<HTMLDivElement>()
  const id = useId()
  const most = Math.max(1, ...days.map(day => day.value))
  const step = Math.max(0, width - 2 * SIDE) / Math.max(1, days.length - 1)
  const base = HEIGHT - BELOW
  const places = days.map((day, at): Point => [SIDE + at * step, base - (day.value / most) * (base - ABOVE)])
  const values = days.map(day => day.value)
  const texts = days.map(day => day.text)
  const said = peaksOf(values, texts, step, TEXT)
  const isEnd = (at: number) => at === 0 || at === days.length - 1
  return (
    <div ref={watch} className="day-wave" style={{ height: HEIGHT }}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={`${label}. ${days.map(day => `${day.label}: ${day.text}`).join(', ')}`}>
          <linearGradient id={`${id}-way`} x1="0" x2="1">
            {STOPS.map(share => (
              <stop key={share} offset={share} stopColor={warm(share)} />
            ))}
          </linearGradient>
          <linearGradient id={`${id}-deep`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="white" stopOpacity="0.62" />
            <stop offset="1" stopColor="white" stopOpacity="0.06" />
          </linearGradient>
          <mask id={`${id}-fade`}>
            <rect width={width} height={HEIGHT} fill={`url(#${id}-deep)`} />
          </mask>
          <g className="drawn">
            <DrawnLine
              keys={days.map(day => day.key)}
              points={places}
              base={base}
              width={width}
              under={{ fill: `url(#${id}-way)`, mask: `url(#${id}-fade)` }}
              stroke={`url(#${id}-way)`}
            />
          </g>
          {days.map((day, at) => {
            const [x = 0, y = base] = places[at] ?? []
            return (
              <g key={day.key} className="point" {...callout(day.card)}>
                {said.has(at) && (
                  <text className="high" style={{ translate: `${x}px ${y - 11}px` }} textAnchor="middle">
                    {day.text}
                  </text>
                )}
                {isEnd(at) && (
                  <text x={at ? x + SIDE : x - SIDE} y={HEIGHT - 6} textAnchor={at ? 'end' : 'start'}>
                    {day.label}
                  </text>
                )}
                <line className="cross" x1={x} x2={x} y1={ABOVE} y2={base} />
                <circle cx={x} cy={y} r="5" data-point />
                <rect x={x - step / 2} y={0} width={Math.max(step, 1)} height={HEIGHT} />
              </g>
            )
          })}
        </svg>
      )}
    </div>
  )
}
