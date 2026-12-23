// Shares on spokes, one shape for each series, with the numbers of one shape alone at its names. Each spoke is a wide strip,
// so the pointer never has to hit a corner.
import { AxisName } from '@/components/charts/AxisName'
import type { Axis } from '@/components/charts/types'
import { callout } from '@/lib/callout'
import { loopOf } from '@/lib/curve'
import { useGlide } from '@/lib/glide'
import { useWidth } from '@/lib/width'

export interface RadarSeries {
  key: string
  label: string
  hue: string
  /** only its outline, behind the others */
  quiet?: boolean
  /** 0 to 1 for each spoke, in the order of the spokes */
  shares: readonly number[]
  /** a share as text, for the spoke at a place */
  text: (share: number, index: number) => string
}
/** The widest reach of a spoke, the room its name needs at the side and above, and how far from its end the name stands. */
const [REACH, WINGS, BROW, APART] = [122, 96, 58, 12]
const RINGS = [0.25, 0.5, 0.75, 1]
const ROOT = 0.03
const SIDE = 0.3

export function Radar({ axes, series, label }: { axes: readonly Axis[]; series: readonly RadarSeries[]; label: string }) {
  const [watch, room] = useWidth<HTMLDivElement>()
  const width = Math.min(room || 2 * (REACH + WINGS), 2 * (REACH + WINGS))
  const radius = Math.max(56, width / 2 - WINGS)
  const [across, down] = [width / 2, radius + BROW]
  const [alone, ...others] = series.filter(one => !one.quiet)
  const place = (index: number, reach: number) => {
    const angle = (2 * Math.PI * index) / axes.length - Math.PI / 2
    return [across + reach * Math.cos(angle), down + reach * Math.sin(angle)] as const
  }
  const shares = useGlide(
    Object.fromEntries(series.flatMap(one => axes.map((axis, index) => [`${one.key}/${axis.key}`, one.shares[index] ?? 0]))),
  )
  const corner = (one: RadarSeries, axis: Axis, index: number) =>
    place(index, radius * Math.max(ROOT, shares[`${one.key}/${axis.key}`] ?? 0))
  const isUpright = (x: number) => Math.abs(x - across) < radius * SIDE
  const anchor = (x: number) => (isUpright(x) ? 'middle' : x > across ? 'start' : 'end')
  const side = (x: number, y: number) => (!isUpright(x) ? 'beside' : y < down ? 'above' : 'below')
  return (
    <div ref={watch} className="radar">
      <svg width={width} height={2 * down} role="img" aria-label={label}>
        {RINGS.map(ring => (
          <circle key={ring} className="ring" cx={across} cy={down} r={radius * ring} />
        ))}
        {series.map(one => (
          <path
            key={one.key}
            className={`shape ${one.hue}`}
            data-quiet={one.quiet || undefined}
            d={loopOf(axes.map((axis, index) => corner(one, axis, index)))}
          />
        ))}
        {axes.map((axis, index) => {
          const [x, y] = place(index, radius)
          const [textX, textY] = place(index, radius + APART)
          const rows = series.map(one => ({ label: one.label, value: one.text(one.shares[index] ?? 0, index), hue: one.hue }))
          return (
            <g key={axis.key} className="spoke" {...callout({ title: axis.says, rows })}>
              <line x1={across} y1={down} x2={x} y2={y} />
              <line className="reach" x1={across} y1={down} x2={x} y2={y} />
              {series.map(one => {
                const [dotX, dotY] = corner(one, axis, index)
                return <circle key={one.key} cx={dotX} cy={dotY} r="4" className={one.hue} />
              })}
              <AxisName
                text={axis.says}
                value={others.length || !alone ? '' : alone.text(shares[`${alone.key}/${axis.key}`] ?? 0, index)}
                x={textX}
                y={textY}
                anchor={anchor(textX)}
                side={side(textX, textY)}
              />
            </g>
          )
        })}
      </svg>
    </div>
  )
}
