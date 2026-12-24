// An amount for each day as one soft wave. The highest days say their number, and each day has a full-height strip to point at.
import { useId } from 'react'
import { DrawnLine } from '@/components/charts/DrawnLine'
import { callout, type Callout } from '@/lib/callout'
import type { Point } from '@/lib/curve'
import type { Veil } from '@/lib/enums.generated'
import { measured } from '@/lib/measured'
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

export function DayWave({ days, label, counts }: { days: readonly WaveDay[]; label: string; counts?: Veil }) {
  const [watch, width] = useWidth<HTMLDivElement>()
  const id = useId()
  const most = Math.max(1, ...days.map(day => day.value))
  const step = Math.max(0, width - 2 * SIDE) / Math.max(1, days.length - 1)
  const base = HEIGHT - BELOW
  const places = days.map((day, index): Point => [SIDE + index * step, base - (day.value / most) * (base - ABOVE)])
  const values = days.map(day => day.value)
  const texts = days.map(day => day.text)
  const said = peaksOf(values, texts, step, TEXT)
  const isEnd = (index: number) => index === 0 || index === days.length - 1
  return (
    <div ref={watch} className="day-wave px-tall" data-counts={counts} {...measured({ tall: HEIGHT })}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={`${label}. ${days.map(day => `${day.label}: ${day.text}`).join(', ')}`}>
          <linearGradient id={`${id}-way`} x1="0" x2="1">
            {STOPS.map(share => (
              <stop key={share} offset={share} className={warm(share)} />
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
          {days.map((day, index) => {
            const [x = 0, y = base] = places[index] ?? []
            return (
              <g key={day.key} className="point" {...callout(day.card)}>
                {said.has(index) && (
                  <text className="high px-at" {...measured({ x, y: y - 11 })} textAnchor="middle">
                    {day.text}
                  </text>
                )}
                {isEnd(index) && (
                  <text x={index ? x + SIDE : x - SIDE} y={HEIGHT - 6} textAnchor={index ? 'end' : 'start'}>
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
