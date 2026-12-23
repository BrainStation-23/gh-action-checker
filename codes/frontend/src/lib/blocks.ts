// The drawing of soft blocks round a ring, seen from above at an angle. Each is a piece of the ring with round corners that
// stands on the floor. Only the walls that look at the reader are drawn, each with the light that falls along it.
import { wallsOf, type Spot, type View, type Wall } from '@/lib/solids'

export const RING = { width: 360, height: 214 } as const
export const RING_VIEW: View = { x: 180, y: 128, squash: 0.45 }
/** A figure on a top lies a little less flat than the floor, so it still reads. */
const LAID = 0.6
const [INNER, OUTER] = [100, 146]
const [LOW, TALL] = [7, 64]
/** the room between two blocks, and how round a corner is */
const [ROOM, SOFT] = [8, 13]
/** An arc is drawn in steps of about this many radians: the ring in small ones, a corner in few. */
const [STEP, CORNER_STEP] = [0.07, 0.2]
const HALF_TURN = Math.PI
const SQUARE = Math.PI / 2

export interface Block {
  /** its place in the list it was made from */
  index: number
  /** where its middle stands on the ring */
  angle: number
  outline: readonly Spot[]
  /** the furthest first */
  walls: readonly Wall[]
}

interface Arc {
  middle: { x: number; y: number }
  radius: number
  from: number
  to: number
  /** the wall looks at the middle of the arc, not away from it */
  inward?: boolean
}
function arcOf({ middle, radius, from, to, inward = false }: Arc): Spot[] {
  const pieces = Math.max(2, Math.ceil(Math.abs(to - from) / (radius > INNER / 2 ? STEP : CORNER_STEP)))
  const side = inward ? -1 : 1
  return Array.from({ length: pieces + 1 }, (_, place) => {
    const angle = from + ((to - from) * place) / pieces
    const [x, y] = [Math.cos(angle), Math.sin(angle)]
    return { x: middle.x + radius * x, y: middle.y + radius * y, lookX: side * x, lookY: side * y }
  })
}

/** Once round a block: its outer side, its far end, its inner side and its near end, with a round corner between each two. */
function outlineOf(from: number, to: number): Spot[] {
  const soft = Math.min(SOFT, INNER * Math.sin(Math.min(SQUARE, (to - from) / 2)) * 0.62)
  const floor = { x: 0, y: 0 }
  const corner = (distance: number, end: number, back: number) => {
    const angle = end + back * Math.asin(soft / distance)
    return { angle, middle: { x: distance * Math.cos(angle), y: distance * Math.sin(angle) } }
  }
  const [outerTo, innerTo] = [corner(OUTER - soft, to, -1), corner(INNER + soft, to, -1)]
  const [outerFrom, innerFrom] = [corner(OUTER - soft, from, 1), corner(INNER + soft, from, 1)]
  return [
    ...arcOf({ middle: floor, radius: OUTER, from: outerFrom.angle, to: outerTo.angle }),
    ...arcOf({ middle: outerTo.middle, radius: soft, from: outerTo.angle, to: to + SQUARE }),
    ...arcOf({ middle: innerTo.middle, radius: soft, from: to + SQUARE, to: innerTo.angle + HALF_TURN }),
    ...arcOf({ middle: floor, radius: INNER, from: innerTo.angle, to: innerFrom.angle, inward: true }),
    ...arcOf({ middle: innerFrom.middle, radius: soft, from: innerFrom.angle + HALF_TURN, to: from + 3 * SQUARE }),
    ...arcOf({ middle: outerFrom.middle, radius: soft, from: from - SQUARE, to: outerFrom.angle }),
  ]
}

/** The first stands at the back and the rest go down both sides, so the front stays low and nothing hides the middle. */
const placeOf = (index: number) => (index % 2 ? 1 : -1) * Math.ceil(index / 2)

/** The floor plan of a ring of so many blocks, the furthest first. */
export function ringOf(count: number): Block[] {
  const slot = (2 * Math.PI) / Math.max(1, count)
  const half = (slot - Math.min(slot * 0.2, ROOM / INNER)) / 2
  return Array.from({ length: count }, (_, index) => {
    const angle = -SQUARE + placeOf(index) * slot
    const outline = outlineOf(angle - half, angle + half)
    return { index, angle, outline, walls: wallsOf(outline) }
  }).sort((one, two) => Math.sin(one.angle) - Math.sin(two.angle))
}

/** How high a block stands for a share from 0 to 1, when so much of it has grown. */
export const liftOf = (share: number, grown = 1) => LOW + (TALL - LOW) * Math.min(1, Math.max(0, share)) * grown

/** The matrix that lays a figure on a block's top, along the ring and never upside down. */
export function layOf({ angle }: Block, lift: number): string {
  const turn = Math.sin(angle) > 1e-6 ? -1 : 1
  const [alongX, alongY] = [-Math.sin(angle) * turn, Math.cos(angle) * turn]
  const middle = (INNER + OUTER) / 2
  const [x, y] = [RING_VIEW.x + middle * Math.cos(angle), RING_VIEW.y + middle * Math.sin(angle) * RING_VIEW.squash - lift]
  return `matrix(${[alongX, alongY * LAID, -alongY, alongX * LAID, x, y].map(part => part.toFixed(3)).join(' ')})`
}
/** The shade the ring stands in. */
export const FLOOR = { cx: RING_VIEW.x + 2, cy: RING_VIEW.y + 5, rx: OUTER * 1.19, ry: OUTER * 1.19 * RING_VIEW.squash * 1.03 } as const
