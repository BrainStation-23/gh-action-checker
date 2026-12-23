// The city a run drives through, seen from above at an angle. x runs right and toward the reader, y left and toward the
// reader. The stops before the jobs stand along the first street; each job is a lane of one large plate; the strands of
// marks leave it on the far side and end in the tower. The rest of the way leads round the front and back to the start.
import { wallsOf, type Spot, type View, type Wall } from '@/lib/solids'

export interface Place {
  x: number
  y: number
}
export interface Slab extends Place {
  wide: number
  deep: number
  round: number
}
export interface Shape {
  outline: readonly Spot[]
  walls: readonly Wall[]
}

const SQUASH = 0.5
/** how far apart two stops of the first street stand, and how large a stop is */
const [STREET, PAD] = [98, 62]
export const PAD_HIGH = 9
/** a lane of the plate: how wide, how long, and how far to the next */
const [LANE, LONG, NEXT] = [70, 144, 80]
export const PLATE_HIGH = 7
export const LANE_HIGH = 6
/** from the street to the plate, and the edge of the plate round its lanes */
const [KERB, EDGE] = [14, 9]
/** how high a mark is in the tower */
export const RISE = 1.06
/** what a mark is wide in a strand, and how far behind the plate the strands run */
const [THREAD, BEHIND] = [0.24, 20]
const TURN = 14
const CORNER_STEPS = 5
const QUARTER = Math.PI / 2

const turned = (x: number, y: number) => ({ x: x - y, y: x + y })
/** Where a place lies on the page. */
export const spotOf = (view: View, { x, y }: Place, high = 0) => ({ x: view.x + x - y, y: view.y + (x + y) * SQUASH - high })
/** What is drawn in a group with this matrix lies on the floor. */
export const floorOf = (view: View) => `matrix(1 ${SQUASH} -1 ${SQUASH} ${view.x} ${view.y})`
/** What is drawn with this matrix lies on a top and faces the reader. It is a little less flat than the floor, so it reads. */
export const layOn = (view: View, place: Place, high: number, flat = 0.62) => {
  const { x, y } = spotOf(view, place, high)
  return `matrix(1 0 0 ${flat} ${x.toFixed(1)} ${y.toFixed(1)})`
}
/** What is drawn with this matrix stands upright and looks at the reader from the left. */
export const standOn = (view: View, place: Place, high = 0) => {
  const { x, y } = spotOf(view, place, high)
  return `matrix(1 ${SQUASH} 0 1 ${x.toFixed(1)} ${y.toFixed(1)})`
}

/** A slab with round corners. One as round as it is wide is a disc. */
export function shapeOf({ x, y, wide, deep, round }: Slab): Shape {
  const [across, down] = [wide / 2 - round, deep / 2 - round]
  const corners = [
    [across, down],
    [-across, down],
    [-across, -down],
    [across, -down],
  ] as const
  const outline = corners.flatMap(([aside, along], corner) =>
    Array.from({ length: CORNER_STEPS + 1 }, (_, step) => {
      const angle = (corner + step / CORNER_STEPS) * QUARTER
      const look = turned(Math.cos(angle), Math.sin(angle))
      const spot = turned(x + aside + round * Math.cos(angle), y + along + round * Math.sin(angle))
      return { ...spot, lookX: look.x * Math.SQRT1_2, lookY: look.y * Math.SQRT1_2 }
    }),
  )
  return { outline, walls: wallsOf(outline) }
}

/** A way along the streets with round corners. */
export function wayOf(places: readonly Place[], turn = TURN): string {
  const [first, ...rest] = places
  if (!first) return ''
  return rest.reduce((path, place, at) => {
    const [before, after] = [places[at] ?? first, rest[at + 1]]
    if (!after) return `${path}L${place.x} ${place.y}`
    const soft = Math.min(turn, apart(before, place) / 2, apart(place, after) / 2)
    const [into, out] = [toward(place, before, soft), toward(place, after, soft)]
    return `${path}L${into.x} ${into.y}Q${place.x} ${place.y} ${out.x} ${out.y}`
  }, `M${first.x} ${first.y}`)
}
const apart = (one: Place, two: Place) => Math.hypot(two.x - one.x, two.y - one.y)
function toward(from: Place, to: Place, by: number): Place {
  const share = by / (apart(from, to) || 1)
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
}

export interface Room extends Place {
  key: string
  wide: number
  deep: number
  /** where a repo drives in, and where its marks leave */
  door: Place
  exit: Place
}
export interface Strand {
  key: string
  marks: number
  places: Place[]
  thick: number
}
export interface City {
  view: View
  /** how high the tower stands */
  tower: number
  width: number
  height: number
  pads: Record<string, Place>
  rooms: Room[]
  plate: Slab
  strands: Strand[]
  /** the way to each stop from the one before it */
  ways: Record<string, Place[]>
  /** from the last stop back to the first */
  back: Place[]
  /** the stops that stand before the plate */
  front: string[]
}

/** The stops that come one after another and the jobs that run at once between them. */
export interface Stops {
  before: readonly string[]
  jobs: readonly { key: string; marks: number }[]
  after: readonly string[]
}

export function cityOf({ before, jobs, after }: Stops): City {
  const street = before.map((key, at) => ({ key, x: at * STREET, y: 0 }))
  const last = street.at(-1) ?? { x: 0, y: 0 }
  const first = last.x + PAD / 2 + 32 + LANE / 2
  const rooms = jobs.map(({ key }, at) => {
    const x = first + at * NEXT
    return { key, x, y: -KERB - EDGE - LONG / 2, wide: LANE, deep: LONG, door: { x, y: 0 }, exit: { x, y: -KERB - EDGE - LONG } }
  })
  const end = first + (jobs.length - 1) * NEXT
  const plate = { x: (first + end) / 2, y: -KERB - EDGE - LONG / 2, wide: end - first + LANE + 2 * EDGE, deep: LONG + 2 * EDGE, round: 26 }
  const total = jobs.reduce((sum, job) => sum + job.marks, 0)
  const tower = { x: end + LANE / 2 + 62, y: -KERB - 2 * EDGE - LONG - BEHIND - (total * THREAD) / 2 }
  const corner = { x: tower.x, y: 84 }
  const strands = jobs.map(({ key, marks }, at) => {
    const outside = jobs.slice(0, at).reduce((sum, job) => sum + job.marks, 0)
    const y = tower.y + (outside + marks / 2 - total / 2) * THREAD
    const exit = rooms[at]?.exit ?? tower
    return { key, marks, thick: Math.max(1.6, marks * THREAD), places: [exit, { x: exit.x, y }, { x: tower.x, y }] }
  })
  const [board, saved, shown] = after
  const pads: Record<string, Place> = Object.fromEntries(street.map(({ key, ...place }) => [key, place]))
  const [savedAt, shownAt] = [
    { x: tower.x, y: -6 },
    { x: tower.x - 146, y: corner.y },
  ]
  if (board) pads[board] = tower
  if (saved) pads[saved] = savedAt
  if (shown) pads[shown] = shownAt
  const ways: Record<string, Place[]> = Object.fromEntries(street.slice(1).map((stop, at) => [stop.key, [street[at] ?? stop, stop]]))
  for (const room of rooms) ways[room.key] = [last, { x: room.x, y: 0 }, { x: room.x, y: room.y + LONG / 2 }]
  if (saved) ways[saved] = [tower, savedAt]
  if (shown) ways[shown] = [savedAt, corner, shownAt]
  const back = [shownAt, { x: 34, y: corner.y }, { x: 34, y: 34 }]
  const view = { x: PAD + 12, y: 112, squash: SQUASH }
  return {
    view,
    tower: total * RISE,
    width: view.x + tower.x - tower.y + PAD + 8,
    height: 486,
    pads,
    rooms,
    plate,
    strands,
    ways,
    back,
    front: [saved, shown].flatMap(key => key ?? []),
  }
}
export const padOf = (place: Place): Slab => ({ ...place, wide: PAD, deep: PAD, round: 19 })
export const laneOf = ({ x, y, wide, deep }: Room): Slab => ({ x, y, wide, deep, round: 17 })

/** The places of so many blocks in a lane, the furthest from the reader first: in one row, or in two. */
export function seatsOf({ x, y, deep }: Room, count: number): Slab[] {
  const rows = count > 2 ? Math.ceil(count / 2) : count
  const side = Math.min(count > 2 ? 28 : 36, (deep - 22) / rows - 5)
  const step = (deep - 14) / rows
  const seats = Array.from({ length: count }, (_, at) => {
    const row = count > 2 ? Math.floor(at / 2) : at
    const aside = count > 2 ? (at % 2 ? 1 : -1) * (side / 2 + 2.5) : 0
    return { x: x + aside, y: y + deep / 2 - 7 - step * (row + 0.5), wide: side, deep: side, round: side * 0.31 }
  })
  return seats.sort((one, two) => one.x + one.y - two.x - two.y)
}
