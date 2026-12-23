// One share on a dial: fine ticks that are lit as far as it goes, an arc under them, the figure in the middle.
import { useId } from 'react'
import { Rolling } from '@/components/ui/rolling'
import { callout, type Callout } from '@/lib/callout'
import { useGliding } from '@/lib/glide'
import { measured } from '@/lib/measured'

const [MID, RADIUS, STEP] = [100, 76, 2.5]
const TICKS = Array.from({ length: 100 / STEP + 1 }, (_, index) => index * STEP)
const MAJOR = 25

function pointAt(percent: number, radius: number) {
  const angle = Math.PI * (1 - percent / 100)
  return [(MID + radius * Math.cos(angle)).toFixed(2), (MID - radius * Math.sin(angle)).toFixed(2)] as const
}

export function Gauge({ share, figure, note, card, hue }: { share: number; figure: string; note: string; card: Callout; hue: string }) {
  const id = useId()
  const percent = useGliding(Math.min(100, Math.max(0, share * 100)))
  const [endX, endY] = pointAt(percent, RADIUS)
  const arc = `M${pointAt(0, RADIUS).join(' ')}A${RADIUS} ${RADIUS} 0 0 1 ${pointAt(100, RADIUS).join(' ')}`
  return (
    <div className={`gauge ${hue}`} {...measured({ v: percent / 100 })} {...callout({ hue, ...card, share })}>
      <svg viewBox="0 0 200 106" aria-hidden="true">
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={MID - RADIUS} x2={endX} y1="0" y2="0">
          <stop offset="0" className="hued" stopOpacity="0.35" />
          <stop offset="1" className="hued" />
        </linearGradient>
        {TICKS.map((tick, place) => {
          const [x1, y1] = pointAt(tick, RADIUS + 20)
          const [x2, y2] = pointAt(tick, RADIUS + (tick % MAJOR ? 14 : 10))
          return (
            <line
              key={tick}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              data-lit={(percent > 0 && tick <= percent) || undefined}
              {...measured({ i: place })}
            />
          )
        })}
        <path d={arc} pathLength="100" />
        <path d={arc} pathLength="100" className="reach" stroke={`url(#${id})`} strokeDasharray={`${percent} 200`} data-point />
        <circle className="bead" cx={endX} cy={endY} r="4.6" />
      </svg>
      <p>
        <b className="figure">
          <Rolling text={figure} />
        </b>
        <small>{note}</small>
      </p>
    </div>
  )
}
