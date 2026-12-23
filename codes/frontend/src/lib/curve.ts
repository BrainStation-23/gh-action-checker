// Lines through points, as svg path commands, and the scale they stand on.
export type Point = readonly [x: number, y: number]

const said = (value: number) => value.toFixed(1)
/** How far a corner of a step is rounded. */
const ROUND = 7
/** How far a closed line leans toward its next point. */
const LEAN = 0.12

/** How steep the line is at each point: level where it turns. */
export function slopesOf(points: readonly Point[]): number[] {
  const between = points.slice(1).map(([x, y], index) => {
    const from = points[index] ?? [x, y]
    return (y - from[1]) / (x - from[0] || 1)
  })
  return points.map((_, index) => {
    const [before, after] = [between[index - 1], between[index]]
    if (before === undefined || after === undefined) return before ?? after ?? 0
    return before * after > 0 ? (2 * before * after) / (before + after) : 0
  })
}

/** One piece of line to each point; the first only says where the line starts. */
export type Pieces = (points: readonly Point[]) => string[]

/** A smooth line that never swings past a point, so it shows no amount that was not there (Fritsch and Carlson). */
export const curvePieces: Pieces = points => {
  const slopes = slopesOf(points)
  return points.map(([x, y], index) => {
    const from = points[index - 1]
    if (!from) return `M${said(x)} ${said(y)}`
    const third = (x - from[0]) / 3
    const [lead, tail] = [from[1] + (slopes[index - 1] ?? 0) * third, y - (slopes[index] ?? 0) * third]
    return `C${said(from[0] + third)} ${said(lead)} ${said(x - third)} ${said(tail)} ${said(x)} ${said(y)}`
  })
}
export const curveOf = (points: readonly Point[]): string => curvePieces(points).join('')

/** The same points as steps with round corners, each half way to the next point. A level step has its corners too, so one
 * line can bend into another. */
export const stepPieces: Pieces = points =>
  points.map(([x, y], index) => {
    const from = points[index - 1]
    if (!from) return `M${said(x)} ${said(y)}`
    const middle = (from[0] + x) / 2
    const round = Math.min(ROUND, (x - from[0]) / 2, Math.abs(y - from[1]) / 2)
    const down = y > from[1] ? round : -round
    return [
      `H${said(middle - round)}`,
      `Q${said(middle)} ${said(from[1])} ${said(middle)} ${said(from[1] + down)}`,
      `V${said(y - down)}`,
      `Q${said(middle)} ${said(y)} ${said(middle + round)} ${said(y)}`,
      `H${said(x)}`,
    ].join('')
  })

/** A line whose points have names: its days. */
export interface Named {
  keys: readonly string[]
  points: readonly Point[]
}
/** The line with a piece for every name there is. One it lacks takes no room, beside the point before it. */
function alongOf({ keys, points }: Named, every: readonly string[], pieces: Pieces): string {
  const own = pieces(points)
  const places = new Map(keys.map((key, index) => [key, index]))
  let last = 0
  const along = every.map(key => {
    const index = places.get(key)
    last = index ?? last
    const point = points[last] ?? [0, 0]
    return (index && own[index]) || pieces([point, point])[1]
  })
  return `${own[0] ?? ''}${along.join('')}`
}
/** Two lines cut into as many pieces, so that one can bend into the other. Null when they have no day in common. */
export function bendOf(from: Named, to: Named, pieces: Pieces): readonly [string, string] | null {
  if (!from.keys.some(key => to.keys.includes(key))) return null
  const every = [...new Set([...from.keys, ...to.keys])].toSorted()
  return [alongOf(from, every, pieces), alongOf(to, every, pieces)]
}

/** A closed line through every point, soft where it turns. */
export function loopOf(points: readonly Point[]): string {
  const pointAt = (index: number): Point => points[(index + points.length) % points.length] ?? [0, 0]
  const parts = points.map((from, index) => {
    const [before, to, after] = [pointAt(index - 1), pointAt(index + 1), pointAt(index + 2)]
    const lead = [from[0] + (to[0] - before[0]) * LEAN, from[1] + (to[1] - before[1]) * LEAN]
    const tail = [to[0] - (after[0] - from[0]) * LEAN, to[1] - (after[1] - from[1]) * LEAN]
    return `C${[...lead, ...tail, ...to].map(said).join(' ')}`
  })
  return `M${pointAt(0).map(said).join(' ')}${parts.join('')}Z`
}

/** What lies between a line and its base. */
export function underOf(line: string, points: readonly Point[], base: number): string {
  const [first, last] = [points[0], points.at(-1)]
  return first && last ? `${line}L${said(last[0])} ${said(base)}L${said(first[0])} ${said(base)}Z` : ''
}

/** The next round number that splits into whole parts: for three of them 3, 6, 15, 30, 45, 60, 75 … */
export function roundTop(most: number, parts: number): number {
  const step = 10 ** Math.floor(Math.log10(Math.max(1, most / parts)))
  const unit = [1, 1.5, 2, 2.5, 4, 5, 10].find(one => Number.isInteger(one * step) && one * step * parts >= most) ?? 10
  return unit * step * parts
}
