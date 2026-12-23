// Soft solids on a floor seen from above at an angle: an outline on the floor, and the walls that look at the reader, each
// with the light that falls along it. The ring of the home page and the city of the page on how it works are made of them.

/** One point of an outline on the floor, and the way the wall above it looks: x across the page, y toward the reader. */
export interface Spot {
  x: number
  y: number
  lookX: number
  lookY: number
}
/** Where the middle of a floor lies on the page, and how flat it is seen. */
export interface View {
  x: number
  y: number
  squash: number
}
/** How much light there is at one place along a wall, both from 0 to 1. */
export interface Glow {
  share: number
  light: number
}
export interface Wall {
  spots: readonly Spot[]
  glows: readonly Glow[]
}

/** where the light stands on the floor: before it and to the left */
const LIGHT = { x: -0.6, y: 0.8 }
/** Two neighbouring stops of a wall's light differ by this much, or lie this far apart. */
const [LIGHTER, FURTHER] = [0.07, 0.3]

const lightAt = (spot: Spot) => 0.5 + 0.5 * (spot.lookX * LIGHT.x + spot.lookY * LIGHT.y)

/** Along a wall that looks at the reader its points run one way across the page, so its light is a plain gradient. */
function glowsOf(spots: readonly Spot[]): Glow[] {
  const across = spots.map(spot => spot.x)
  const [start, end] = [Math.min(...across), Math.max(...across)]
  const all = spots
    .map(spot => ({ share: (spot.x - start) / (end - start || 1), light: lightAt(spot) }))
    .sort((one, two) => one.share - two.share)
  return all.filter((glow, place) => {
    if (place === 0 || place === all.length - 1) return true
    const before = all
      .slice(0, place)
      .findLast((one, index) => index === 0 || Math.abs(one.light - glow.light) >= LIGHTER || glow.share - one.share >= FURTHER)
    return before === all[place - 1]
  })
}

const seen = (spot: Spot | undefined) => (spot?.lookY ?? 0) > 1e-6

/** The runs of an outline that look at the reader, each with one spot more at both ends, so two walls meet without a crack. */
export function wallsOf(outline: readonly Spot[]): Wall[] {
  const start = outline.findIndex((spot, place) => seen(spot) && !seen(outline.at(place - 1)))
  const round = [...outline.slice(start), ...outline.slice(0, start)]
  const walls: Wall[] = []
  let from = 0
  while (from < round.length) {
    if (!seen(round[from])) {
      from += 1
      continue
    }
    const here = from
    const next = round.findIndex((spot, place) => place > here && !seen(spot))
    const to = next < 0 ? round.length : next
    const [before, run, after] = [round.at(from - 1), round.slice(from, to), round[to % round.length]]
    walls.push({ spots: [...(before ? [before] : []), ...run, ...(after ? [after] : [])], glows: glowsOf(run) })
    from = to
  }
  return walls.sort((one, two) => depthOf(one) - depthOf(two))
}
const depthOf = ({ spots }: Wall) => spots.reduce((sum, spot) => sum + spot.y, 0) / spots.length

const pointOf = ({ x, y, squash }: View, spot: Pick<Spot, 'x' | 'y'>, lift: number) =>
  `${(x + spot.x).toFixed(1)} ${(y + spot.y * squash - lift).toFixed(1)}`
const lineOf = (view: View, spots: readonly Pick<Spot, 'x' | 'y'>[], lift = 0) => spots.map(spot => pointOf(view, spot, lift)).join('L')
export const wallPath = (view: View, { spots }: Wall, lift: number) => `M${lineOf(view, spots, lift)}L${lineOf(view, spots.toReversed())}Z`
export const topPath = (view: View, outline: readonly Spot[], lift: number) => `M${lineOf(view, outline, lift)}Z`
/** Everything over the front edge of a solid: what stands lower than the floor is cut off there. */
export const overPath = (view: View, { spots }: Wall, reach: number) =>
  `M${lineOf(view, spots, reach)}L${lineOf(view, spots.toReversed())}Z`
