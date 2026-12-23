// Shares that do not add up to a whole, as rings inside one another: each closes when its share is all of it.
import { Rolling } from '@/components/ui/rolling'
import { callout } from '@/lib/callout'

export interface RingShare {
  key: string
  label: string
  text: string
  /** 0 to 1 */
  value: number
  hue: string
}
const FIRST = 54
const STEP = 12.5

export function Rings({ rings, share, label }: { rings: readonly RingShare[]; share: (part: number) => string; label: string }) {
  return (
    <div className="rings">
      <svg viewBox="0 0 120 120" role="img" aria-label={label}>
        {rings.map((ring, at) => (
          <g
            key={ring.key}
            style={{ '--b': ring.hue }}
            data-follow
            {...callout({ title: ring.label, value: share(ring.value), note: ring.text, share: ring.value })}
          >
            <circle className="track" cx="60" cy="60" r={FIRST - at * STEP} />
            {ring.value > 0 && (
              <circle
                className="arc"
                cx="60"
                cy="60"
                r={FIRST - at * STEP}
                pathLength="100"
                strokeDasharray={`${Math.min(100, ring.value * 100)} 100`}
              />
            )}
          </g>
        ))}
      </svg>
      <ul>
        {rings.map(ring => (
          <li key={ring.key} style={{ '--b': ring.hue }}>
            <i />
            <p>
              {ring.label}
              <small>
                <Rolling text={ring.text} />
              </small>
            </p>
            <b className="figure">
              <Rolling text={share(ring.value)} />
            </b>
          </li>
        ))}
      </ul>
    </div>
  )
}
