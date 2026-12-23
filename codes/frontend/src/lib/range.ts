// A range on a scale of steps. A place on it is counted in steps from the left, so a scale of 0, 10, 100, 1000 moves as
// evenly under a hand as one of single per cents.
import { within } from '@/lib/numbers'
import { curveOf, underOf, type Point } from '@/lib/curve'

/** From, to and how many rows stand there. The same number twice is a value with a step of its own. */
export type Step = readonly [low: number, high: number, count: number]
/** What is asked for; an open end is null. */
export interface Bounds {
  low: number | null
  high: number | null
}
export type Places = readonly [low: number, high: number]
export const ENDS = ['low', 'high'] as const
export type End = (typeof ENDS)[number]

export const OPEN: Bounds = { low: null, high: null }
export const isOpen = ({ low, high }: Bounds) => low === null && high === null

const plain = (value: number) => Number(value.toFixed(2))

function placeOf(steps: readonly Step[], value: number, end: End): number {
  const index =
    end === 'low'
      ? steps.findIndex(([from, to]) => (to > from ? value < to : value <= from))
      : steps.findLastIndex(([from, to]) => (to > from ? value > from : value >= from))
  const [from, to] = steps[index] ?? [0, 0]
  if (index < 0) return end === 'low' ? steps.length : 0
  if (to === from) return end === 'low' ? index : index + 1
  return index + within((value - from) / (to - from), 0, 1)
}

/** Moves one end by hand; the other stays, and they keep a notch apart. */
export function moved([low, high]: Places, end: End, to: number, last: number, notch: number): Places {
  return end === 'low' ? [within(to, 0, Math.max(0, high - notch)), high] : [low, within(to, low + notch, last)]
}

/** What is asked for may be narrower than a step; only a value with a step of its own takes the whole of it. */
export function placesOf(steps: readonly Step[], { low, high }: Bounds): Places {
  const to = high === null ? steps.length : placeOf(steps, high, 'high')
  const from = low === null ? 0 : placeOf(steps, low, 'low')
  if (from < to) return [from, to]
  const index = Math.max(0, Math.ceil(to) - 1)
  const [first, last] = steps[index] ?? [0, 1]
  return first === last ? [index, index + 1] : [to, to]
}

/** The numbers under the two places. */
export function valuesOf(steps: readonly Step[], [low, high]: Places): Places {
  const start = within(Math.floor(low), 0, steps.length - 1)
  const stop = within(Math.ceil(high) - 1, 0, steps.length - 1)
  const [from = 0, to = 0] = steps[start] ?? []
  const [last = 0, end = 0] = steps[stop] ?? []
  return [plain(from + (to - from) * (low - start)), plain(last + (end - last) * (high - stop))]
}

export function boundsOf(steps: readonly Step[], places: Places): Bounds {
  const [low, high] = valuesOf(steps, places)
  return { low: places[0] > 0 ? low : null, high: places[1] < steps.length ? high : null }
}

/** One end typed as a number. A low above the high changes places with it. */
export function typedOver(steps: readonly Step[], places: Places, end: End, value: number): Places {
  const asked: Bounds = { ...boundsOf(steps, places), [end]: value }
  const { low, high } = asked
  if (low !== null && high !== null && low > high) return placesOf(steps, { low: high, high: low })
  return placesOf(steps, { low, high })
}

/** On a long scale each row lifts its neighbours a little too, so the wave swells where many rows are near each other. */
const LONG = 12
const [NEAR, NEARER] = [0.35, 0.8]
/** a single row is still seen beside a hundred */
const LEAST = 0.09
function swell(steps: readonly Step[]): number[] {
  const counts = steps.map(([, , count]) => count)
  if (counts.length < LONG) return counts
  const countAt = (index: number) => counts[index] ?? 0
  return counts.map(
    (count, index) => count + NEARER * (countAt(index - 1) + countAt(index + 1)) + NEAR * (countAt(index - 2) + countAt(index + 2)),
  )
}

/** The wave over the scale: its crest and what lies under it, on a ground of `size` for each step. */
export function waveOf(steps: readonly Step[], size: number, height: number): readonly [crest: string, under: string] {
  const lifts = swell(steps)
  const most = Math.max(1, ...lifts)
  const points = lifts.map((lift, index): Point => [(index + 0.5) * size, height - (lift ? within(lift / most, LEAST, 1) * height : 0)])
  const [first, last] = [points[0]?.[1] ?? height, points.at(-1)?.[1] ?? height]
  const line: Point[] = [[0, (first + height) / 2], ...points, [steps.length * size, (last + height) / 2]]
  const crest = curveOf(line)
  return [crest, underOf(crest, line, height)]
}
