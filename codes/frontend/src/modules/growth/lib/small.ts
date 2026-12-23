// The small pictures: every repo of a module on one time axis, each as tall as its own largest size.
import type { Span } from '@/lib/geometry'
import { curveOf, underOf, type Point } from '@/lib/curve'
import type { GrowthRow, Tally } from '@/lib/dto'
import { FILE_KIND, GROWTH_SIGN, type FileKind, type GrowthSign } from '@/lib/enums.generated'
import { shareOf } from '@/modules/growth/lib/checks'
import { STACK } from '@/modules/growth/lib/scene'

export const [WIDE, TALL] = [240, 72]
/** Half of how wide a rise is, so a commit is a soft step and not a cliff. */
const SOFT = 2.2

const secondsOf = (moment: string) => Date.parse(moment) / 1000

/** From the first commit of all repos to the last. */
export function spanOf(rows: readonly GrowthRow[]): Span {
  const ends = rows.flatMap(row => [row.points[0]?.[0] ?? secondsOf(row.first), row.points.at(-1)?.[0] ?? secondsOf(row.last)])
  const from = Math.min(...ends)
  return [from, Math.max(from + 1, ...ends)]
}
export const placeIn = ([from, to]: Span, moment: number) => ((moment - from) / (to - from)) * WIDE

export interface Layer {
  kind: FileKind
  path: string
}
/** The layers of one repo, the highest first, each with everything under it. */
export function layersOf({ points }: GrowthRow, span: Span): Layer[] {
  const sums = points.map(([, ...sizes]) => {
    let sum = 0
    return STACK.map(kind => (sum += sizes[FILE_KIND.indexOf(kind)] ?? 0))
  })
  const most = Math.max(1, ...sums.map(row => row.at(-1) ?? 0))
  const y = (index: number, layer: number) => TALL - ((sums[index]?.[layer] ?? 0) / most) * (TALL - 4)
  return STACK.map((kind, layer) => {
    const line: Point[] = []
    points.forEach(([moment = 0], index) => {
      const x = placeIn(span, moment)
      const start = Math.max((line.at(-1)?.[0] ?? -1) + 0.1, x - SOFT, 0)
      line.push([start, index ? y(index - 1, layer) : TALL], [Math.max(start + 0.1, Math.min(WIDE, x + SOFT)), y(index, layer)])
    })
    const last = line.at(-1)
    if (last && last[0] < WIDE) line.push([WIDE, last[1]])
    return { kind, path: underOf(curveOf(line), line, TALL) }
  }).reverse()
}

const OWN_SORTS = ['name', 'lines', 'commits', 'first', 'last'] as const
export const SORTS = [...OWN_SORTS, ...GROWTH_SIGN] as const
export type Sort = (typeof SORTS)[number]
export const isSign = (sort: Sort): sort is GrowthSign => GROWTH_SIGN.some(sign => sign === sort)

const linesOf = (row: GrowthRow) => row.sizes.reduce((sum, lines) => sum + lines, 0)
/** The larger value comes first. */
export function valueOf(row: GrowthRow, sort: Exclude<Sort, 'name'>): number {
  if (sort === 'lines') return linesOf(row)
  if (sort === 'commits') return row.commits
  if (sort === 'first') return -secondsOf(row.first)
  if (sort === 'last') return secondsOf(row.last)
  const tally: Tally | null = row.signs[sort]
  return tally ? shareOf(tally) : -1
}
