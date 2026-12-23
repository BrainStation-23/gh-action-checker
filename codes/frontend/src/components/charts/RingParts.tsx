// The shares of a whole around a middle, each with round corners and the same gap to the next.
import type { ReactNode } from 'react'
import { callout, type Callout } from '@/lib/callout'
import { useGlide } from '@/lib/glide'
import { sectorPath, spansOf, turnsOf } from '@/lib/sector'

export interface RingPart {
  key: string
  /** 0 to 1 */
  share: number
  hue: string
  className?: string | undefined
  card: Callout
}
const RING = { middle: 60, inner: 44.5, outer: 58, corner: 4.5 }
const GAP = 2.6

export function RingParts({ parts, children }: { parts: readonly RingPart[]; children: ReactNode }) {
  const shares = useGlide(Object.fromEntries(parts.map(part => [part.key, part.share])))
  const spans = spansOf(
    parts.map(part => shares[part.key] ?? part.share),
    turnsOf(GAP, (RING.inner + RING.outer) / 2),
  )
  return (
    <div className="part-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        {parts.map(({ key, share, hue, className, card }, at) => {
          const span = spans[at]
          return (
            span && (
              <path
                key={key}
                className={className}
                d={sectorPath(span, RING)}
                style={{ '--b': hue }}
                data-follow
                {...callout({ hue, ...card, share })}
              />
            )
          )
        })}
      </svg>
      <p>{children}</p>
    </div>
  )
}
