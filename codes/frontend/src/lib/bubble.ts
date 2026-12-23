// The shape of a callout: a rounded box and its tail as one line for the rim, and the tail alone to be filled.
export interface Size {
  width: number
  height: number
}
export interface Edges {
  left: number
  right: number
  top: number
  bottom: number
}
export interface Stand {
  left: number
  top: number
  /** the tail's tip, from the left of the box */
  tail: number
  below: boolean
}

/** How far the drawn skin reaches past the box: room for the tail. */
const SKIN = 16
const TAIL = 10
const HALF = 11
const RADIUS = 17
const EDGE = 8

const clamp = (value: number, least: number, most: number) => Math.max(least, Math.min(Math.max(least, most), value))

/** Above the mark, under it when there is no room, and slid along its edge to stay in the window. */
export function standOf(box: Size, mark: Edges, view: Size): Stand {
  const above = mark.top - TAIL - box.height
  const below = above < EDGE && view.height - mark.bottom > mark.top
  const left = Math.round(clamp((mark.left + mark.right - box.width) / 2, EDGE, view.width - EDGE - box.width))
  return {
    left,
    top: Math.round(below ? mark.bottom + TAIL : Math.max(EDGE, above)),
    tail: clamp((mark.left + mark.right) / 2 - left, RADIUS + HALF, box.width - RADIUS - HALF),
    below,
  }
}

type Side = Pick<Stand, 'tail' | 'below'>
/** The tail alone, from one side of its foot to the other. `way` is -1 when the line is drawn from right to left. */
function tailLine({ height }: Size, { tail, below }: Side, way: 1 | -1): string {
  const middle = SKIN + tail
  const foot = below ? SKIN : SKIN + height
  const tip = below ? foot - TAIL : foot + TAIL
  const [base, near] = [HALF * 0.45, 2.2]
  return (
    `${middle - way * HALF} ${foot}C${middle - way * base} ${foot} ${middle - way * near} ${tip} ${middle} ${tip}` +
    `C${middle + way * near} ${tip} ${middle + way * base} ${foot} ${middle + way * HALF} ${foot}`
  )
}
export const tailPath = (box: Size, side: Side): string => `M${tailLine(box, side, 1)}Z`

/** The outline in the skin's own coordinates. */
export function bubblePath(box: Size, side: Side): string {
  const [left, top, right, bottom] = [SKIN, SKIN, SKIN + box.width, SKIN + box.height]
  const corner = (x: number, y: number) => `A${RADIUS} ${RADIUS} 0 0 1 ${x} ${y}`
  return [
    `M${left + RADIUS} ${top}`,
    side.below ? `L${tailLine(box, side, 1)}` : '',
    `L${right - RADIUS} ${top}`,
    corner(right, top + RADIUS),
    `L${right} ${bottom - RADIUS}`,
    corner(right - RADIUS, bottom),
    side.below ? '' : `L${tailLine(box, side, -1)}`,
    `L${left + RADIUS} ${bottom}`,
    corner(left, bottom - RADIUS),
    `L${left} ${top + RADIUS}`,
    corner(left + RADIUS, top),
    'Z',
  ].join('')
}
