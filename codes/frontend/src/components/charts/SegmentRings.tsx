// Rings inside one another, each cut into equal parts, one for each thing it counts. A filled part is a thing that has it.
import { useState } from 'react'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { callout } from '@/lib/callout'
import { measured } from '@/lib/measured'
import { sectorPath, turnsOf } from '@/lib/sector'

export interface SegmentRing {
  key: string
  label: string
  icon: string
  text: string
  hue: string
  /** the names of the things, and whether each has it: the ones that do come first */
  parts: readonly (readonly [name: string, has: boolean])[]
}
const OUTER = 59
const HOLE = 18
const CORNER = 2.6
/** between two parts, and between two rings */
const CUT = 2.2

export function SegmentRings({ rings, label, names }: { rings: readonly SegmentRing[]; label: string; names: (list: string[]) => string }) {
  const [lit, setLit] = useState<string | null>(null)
  const step = (OUTER - HOLE) / Math.max(1, rings.length)
  const point = (key: string | null) => () => {
    setLit(key)
  }
  return (
    <div className="segment-rings" onPointerLeave={point(null)}>
      <svg viewBox="0 0 120 120" role="img" aria-label={label}>
        {rings.map((ring, index) => {
          const size = 1 / ring.parts.length
          const [outer, inner] = [OUTER - index * step, OUTER - (index + 1) * step + CUT]
          const cut = turnsOf(CUT, (outer + inner) / 2) / 2
          const has = ring.parts.filter(([, yes]) => yes).map(([name]) => name)
          return (
            <g
              key={ring.key}
              data-dim={(lit !== null && lit !== ring.key) || undefined}
              className={ring.hue}
              {...measured({ i: index })}
              onPointerEnter={point(ring.key)}
              data-follow
              {...callout({ title: ring.label, value: ring.text, note: names(has), hue: ring.hue, share: has.length * size })}
            >
              {ring.parts.map(([name, yes], part) => (
                <path
                  key={name}
                  data-has={yes || undefined}
                  d={sectorPath({ from: part * size + cut, to: (part + 1) * size - cut }, { middle: 60, inner, outer, corner: CORNER })}
                />
              ))}
            </g>
          )
        })}
      </svg>
      <ul>
        {rings.map(ring => (
          <li
            key={ring.key}
            data-dim={(lit !== null && lit !== ring.key) || undefined}
            className={ring.hue}
            onPointerEnter={point(ring.key)}
          >
            <span className="hue">
              <Icon name={ring.icon} />
            </span>
            {ring.label}
            <b>
              <Rolling text={ring.text} />
            </b>
          </li>
        ))}
      </ul>
    </div>
  )
}
