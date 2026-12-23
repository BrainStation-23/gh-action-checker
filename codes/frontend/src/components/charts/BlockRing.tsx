// A ring of soft blocks, one for each thing, as tall as its share and as warm: the lowest is a cool sky, the highest a
// dawn. Its icon and its figure lie on its top. They grow once, one after another, when the ring first appears.
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import spriteUrl from '@/sprite.svg?url'
import { callout, type Callout } from '@/lib/callout'
import { Light, Solid } from '@/components/charts/Solid'
import { FLOOR, layOf, liftOf, RING, RING_VIEW, ringOf } from '@/lib/blocks'
import { calm } from '@/lib/dom'
import { useGlide } from '@/lib/glide'
import { measured } from '@/lib/measured'
import { Link } from '@/lib/router'
import { warmHue } from '@/lib/warmth'

export interface RingBlock {
  key: string
  label: string
  icon: string
  figure: string
  share: number
  href: string
  card: Callout
}
/** Each block takes this long to grow and starts this long after the one before it; all of them within the last. */
const [GROW_MS, NEXT_MS, ALL_NEXT_MS] = [900, 45, 500]
/** With more blocks than this a top has room for its icon only. */
const FIGURES = 18
/** how large an icon lies on a top, and how far it and the figure stand from the middle */
const [ICON, ASIDE] = [15, 10]
const settle = (time: number) => 1 - (1 - Math.min(1, Math.max(0, time))) ** 4

/** How much of the block at a place has grown by now, from 0 to 1. */
function useGrown(count: number): (index: number) => number {
  const next = Math.min(NEXT_MS, ALL_NEXT_MS / Math.max(1, count))
  const whole = GROW_MS + next * count
  const [first] = useState(whole)
  const [went, setWent] = useState(() => (calm() ? 1 : 0))
  useEffect(() => {
    if (calm()) return undefined
    const start = performance.now()
    let frame = 0
    const step = (now: number) => {
      setWent(Math.min(1, (now - start) / first))
      if (now - start < first) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [first])
  return index => settle((went * whole - index * next) / GROW_MS)
}

/** The shade under the ring. */
const Shade = ({ id }: { id: string }) => (
  <defs>
    <radialGradient id={`${id}-floor`}>
      <stop className="floor-none" offset="0.54" />
      <stop className="floor-deep" offset="0.74" />
      <stop className="floor-thin" offset="0.88" />
      <stop className="floor-none" offset="1" />
    </radialGradient>
  </defs>
)

/** What lies on a top: an icon, and the figure beside it where there is room. */
function Face({ icon, figure }: { icon: string; figure: string }) {
  const box = { x: (figure ? -ASIDE : 0) - ICON / 2, y: -ICON / 2, width: ICON, height: ICON }
  return (
    <>
      {icon.startsWith('/') ? <image href={icon} {...box} /> : <use href={`${spriteUrl}#${icon}`} {...box} />}
      {figure && <text x={ASIDE}>{figure}</text>}
    </>
  )
}

export function BlockRing({ blocks, label, children }: { blocks: readonly RingBlock[]; label: string; children: ReactNode }) {
  const id = useId()
  const grown = useGrown(blocks.length)
  const plan = useMemo(() => ringOf(blocks.length), [blocks.length])
  const shares = useGlide(Object.fromEntries(blocks.map(block => [block.key, block.share])))
  const figures = blocks.length <= FIGURES
  return (
    <div className="block-ring">
      <svg className="solids" viewBox={`0 0 ${RING.width} ${RING.height}`} role="group" aria-label={label}>
        <Light id={id} />
        <Shade id={id} />
        <ellipse {...FLOOR} fill={`url(#${id}-floor)`} />
        {plan.map(place => {
          const block = blocks[place.index]
          if (!block) return null
          const share = shares[block.key] ?? block.share
          const lift = liftOf(share, grown(place.index))
          return (
            <Link
              key={block.key}
              href={block.href}
              className="tint"
              aria-label={block.label}
              {...measured({ hue: warmHue(share) })}
              data-testid={`ring-${block.key}`}
              data-follow
              {...callout(block.card)}
            >
              <Solid light={id} name={place.index} view={RING_VIEW} outline={place.outline} walls={place.walls} lift={lift} />
              <g transform={layOf(place, lift)} aria-hidden="true">
                <Face icon={block.icon} figure={figures ? block.figure : ''} />
              </g>
            </Link>
          )
        })}
      </svg>
      <div className="ring-says">{children}</div>
    </div>
  )
}
