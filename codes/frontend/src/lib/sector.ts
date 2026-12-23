// The parts of a ring as svg paths, with round corners. Places on the ring are in turns, clockwise from the top.
const TURN = 2 * Math.PI
/** A part too small to see still shows as a line. */
const LEAST = 0.004
const WHOLE = 0.9995

export interface Span {
  from: number
  to: number
}
export interface Band {
  middle: number
  inner: number
  outer: number
  corner: number
}
/** A length along a circle, in turns. */
export const turnsOf = (length: number, radius: number) => length / (TURN * radius)

/** Where the shares of a whole stand on the ring, a gap between each two. */
export function spansOf(shares: readonly number[], gap: number): Span[] {
  const space = shares.length > 1 ? gap : 0
  let at = 0
  return shares.map(share => {
    const [middle, half] = [at + share / 2, Math.max(LEAST, share - space) / 2]
    at += share
    return { from: middle - half, to: middle + half }
  })
}

function wholeRing({ middle, inner, outer }: Band): string {
  const circle = (radius: number, way: 0 | 1) => {
    const arc = `A${radius} ${radius} 0 1 ${way}`
    return `M${middle} ${middle - radius}${arc} ${middle} ${middle + radius}${arc} ${middle} ${middle - radius}Z`
  }
  return circle(outer, 1) + circle(inner, 0)
}

/** The corners are as round as the part has room for: a short part ends as a pill. */
export function sectorPath({ from, to }: Span, band: Band): string {
  if (to - from >= WHOLE) return wholeRing(band)
  const { middle, inner, outer, corner } = band
  const at = (turn: number, radius: number) => {
    const angle = TURN * (turn - 0.25)
    return `${(middle + radius * Math.cos(angle)).toFixed(2)} ${(middle + radius * Math.sin(angle)).toFixed(2)}`
  }
  const round = Math.min(corner, (outer - inner) / 2, ((to - from) * TURN * inner) / 2)
  const [out, into] = [turnsOf(round, outer), turnsOf(round, inner)]
  const long = (cut: number) => (to - from - cut * 2 > 0.5 ? 1 : 0)
  return [
    `M${at(from + out, outer)}A${outer} ${outer} 0 ${long(out)} 1 ${at(to - out, outer)}`,
    `Q${at(to, outer)} ${at(to, outer - round)}L${at(to, inner + round)}Q${at(to, inner)} ${at(to - into, inner)}`,
    `A${inner} ${inner} 0 ${long(into)} 0 ${at(from + into, inner)}`,
    `Q${at(from, inner)} ${at(from, inner + round)}L${at(from, outer - round)}Q${at(from, outer)} ${at(from + out, outer)}Z`,
  ].join('')
}
