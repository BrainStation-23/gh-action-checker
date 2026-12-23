// Many things at once, one soft-cornered cell each: its colour says what it is, how deep the colour is says how big.
import { callout, type Callout } from '@/lib/callout'
import { useWidth } from '@/lib/width'
import { Link } from '@/lib/router'

export interface Cell {
  key: string
  href: string
  hue: string
  /** 0 to 1 */
  depth: number
  says: string
  card: Callout
}
const ACROSS = 27
/** the round line a cell is drawn with, which rounds its corners, and what is left between two cells */
const [SOFT, GAP] = [15, 2.6]
/** how much of its colour a cell shows, in percent */
const [PALEST, DEEPEST] = [24, 92]

const RADIUS = ACROSS / Math.sqrt(3)
/** The corners of every cell round its middle. */
const CELL = Array.from({ length: 6 }, (_, at) => {
  const [angle, reach] = [((60 * at - 30) * Math.PI) / 180, (ACROSS - GAP - SOFT) / Math.sqrt(3)]
  return `${(reach * Math.cos(angle)).toFixed(1)},${(reach * Math.sin(angle)).toFixed(1)}`
}).join(' ')

export function Honeycomb({ cells, label }: { cells: readonly Cell[]; label: string }) {
  const [watch, width] = useWidth<HTMLDivElement>()
  const columns = Math.max(4, Math.floor((width - ACROSS / 2) / ACROSS))
  const height = Math.ceil(cells.length / columns) * RADIUS * 1.5 + RADIUS / 2
  return (
    <div ref={watch} className="comb">
      {width > 0 && (
        <svg width={columns * ACROSS + ACROSS / 2} height={height} role="group" aria-label={label}>
          {cells.map((cell, at) => {
            const row = Math.floor(at / columns)
            const x = ACROSS / 2 + (at % columns) * ACROSS + (row % 2 ? ACROSS / 2 : 0)
            const y = RADIUS + row * RADIUS * 1.5
            const share = Math.round(PALEST + (DEEPEST - PALEST) * cell.depth)
            return (
              <Link
                key={cell.key}
                href={cell.href}
                aria-label={cell.says}
                style={{ translate: `${x}px ${y}px` }}
                {...callout({ hue: cell.hue, ...cell.card })}
              >
                <polygon
                  points={CELL}
                  strokeWidth={SOFT}
                  style={{ '--b': `color-mix(in oklab, ${cell.hue} ${share}%, var(--panel))` }}
                />
              </Link>
            )
          })}
        </svg>
      )}
    </div>
  )
}
