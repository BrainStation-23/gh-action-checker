// Where everything stands in the picture. Every commit has a slot of the same width; the water rises as its slot begins
// and stays flat to its end, so one large commit is a wall and many small ones are a slope.
import { roundTop, slopesOf, type Point } from '@/lib/curve'
import type { GrowthStep, Sizes } from '@/lib/dto'
import { FILE_KIND, type FileKind } from '@/lib/enums.generated'

/** The layers from the floor up: a dawn under a sky. */
export const STACK: readonly FileKind[] = ['other', 'code', 'config', 'test', 'docs']
const PLACES = STACK.map(kind => FILE_KIND.indexOf(kind))
/** A rise is this wide where there is room; points stand at least so far apart; water this high is still seen. */
const [RISE, APART, LEAST] = [56, 3, 2]
const LINES = 3

export interface Box {
  width: number
  height: number
}
export interface Scene {
  /** px over the floor: a row for every layer with those under it, a value for every column */
  tops: readonly Float32Array[]
  slot: number
  /** lines at the height the water can reach */
  peak: number
  /** px kept free over the water */
  sky: number
  /** round numbers of lines, each with its height over the floor */
  marks: readonly { lines: number; up: number }[]
}

export const linesIn = (sizes: Sizes, hidden: ReadonlySet<FileKind>) =>
  FILE_KIND.reduce((sum, kind, at) => sum + (hidden.has(kind) ? 0 : (sizes[at] ?? 0)), 0)

interface Stand {
  x: number
  /** the step it shows, -1 for what was there before */
  at: number
}
function standsOf(count: number, slot: number): Stand[] {
  const every = Math.max(1, Math.ceil(APART / slot))
  const stands: Stand[] = [{ x: 0, at: -1 }]
  for (let from = 0; from < count; from += every) {
    const [start, end, at] = [from * slot, Math.min(count, from + every) * slot, Math.min(count, from + every) - 1]
    const rise = Math.min(end - start, RISE)
    stands.push({ x: start + rise, at })
    if (end - start - rise > 1) stands.push({ x: end, at })
  }
  return stands
}

/** The smooth line through some points, read off at even columns. */
function readOff(points: readonly Point[], columns: number, gap: number): Float32Array {
  const slopes = slopesOf(points)
  let at = 1
  return new Float32Array(columns).map((_, column) => {
    const x = column * gap
    while (at < points.length - 1 && x > (points[at]?.[0] ?? 0)) at++
    const [from, to] = [points[at - 1] ?? [0, 0], points[at] ?? [0, 0]]
    const wide = to[0] - from[0] || 1
    const t = Math.min(1, Math.max(0, (x - from[0]) / wide))
    const [two, three] = [t * t, t * t * t]
    const lead = (slopes[at - 1] ?? 0) * wide * (three - 2 * two + t)
    const tail = (slopes[at] ?? 0) * wide * (three - two)
    return from[1] + (3 * two - 2 * three) * (to[1] - from[1]) + lead + tail
  })
}

export function sceneOf(steps: readonly GrowthStep[], hidden: ReadonlySet<FileKind>, box: Box, sky: number, columns: number): Scene {
  const slot = box.width / steps.length
  const peak = Math.max(1, ...steps.map(step => linesIn(step.sizes, hidden)))
  const tall = box.height - sky
  const stands = standsOf(steps.length, slot)
  const gap = box.width / (columns - 1)
  const under = new Float32Array(columns)
  const tops = STACK.map((kind, layer) => {
    const of = (at: number) => (hidden.has(kind) ? 0 : (steps[at]?.sizes[PLACES[layer] ?? 0] ?? 0))
    const points = stands.map(({ x, at }): Point => [x, (of(at) / peak) * tall])
    readOff(points, columns, gap).forEach((up, column) => {
      under[column] = (under[column] ?? 0) + (up > 0.2 ? Math.max(LEAST, up) : 0)
    })
    return under.slice()
  })
  const step = roundTop(peak, LINES) / LINES
  const marks = Array.from({ length: LINES }, (_, at) => step * (at + 1))
    .filter(lines => lines <= peak)
    .map(lines => ({ lines, up: (lines / peak) * tall }))
  return { tops, slot, peak, sky, marks }
}

/** How high the water stands at a place, in px over the floor. */
export function heightAt({ tops }: Scene, x: number, width: number): number {
  const row = tops.at(-1)
  if (!row?.length || !width) return 0
  const place = (Math.min(width, Math.max(0, x)) / width) * (row.length - 1)
  const at = Math.floor(place)
  const [from, to] = [row[at] ?? 0, row[at + 1] ?? row[at] ?? 0]
  return from + (to - from) * (place - at)
}

/** Where a commit has come up: the end of its rise. */
export const riseOf = ({ slot }: Pick<Scene, 'slot'>, at: number) => at * slot + Math.min(slot, RISE)
export const stepAt = ({ slot }: Pick<Scene, 'slot'>, x: number, count: number) => Math.min(count - 1, Math.max(0, Math.floor(x / slot)))
