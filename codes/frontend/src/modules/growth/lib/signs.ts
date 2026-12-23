// Where the signs of what came for the first time stand over the water: each on the lane with room for it, its name beside
// it while there is room for names, and close ones on one pane.
import type { GrowthStep } from '@/lib/dto'
import type { Milestone } from '@/lib/enums.generated'
import { riseOf } from '@/modules/growth/lib/scene'

export interface First {
  key: Milestone
  /** the commit it came with */
  stepIndex: number
}
export interface Sign {
  firsts: readonly First[]
  /** where its commit has come up */
  x: number
  left: number
  width: number
  lane: number
  named: boolean
}
interface Group {
  firsts: readonly First[]
  x: number
  named: boolean
}

export const LANE = 36
const [LANES, EDGE, GAP, NEAREST] = [3, 8, 8, 26]
/** px of a sign without its name, of what a name needs beside its letters, and of the pane around them. */
const [ALONE, BESIDE, PANE] = [28, 8, 4]

export const firstsOf = (steps: readonly GrowthStep[]): First[] =>
  steps.flatMap(({ firsts }, index) => firsts.map(key => ({ key, stepIndex: index })))

const widthOf = ({ firsts, named }: Group, wideOf: (key: Milestone) => number) =>
  firsts.reduce((sum, { key }) => sum + ALONE + (named ? wideOf(key) + BESIDE : 0), PANE)

/** Every pane on the first lane that is free where it wants to stand; null when one finds no room. */
function laidOut(groups: readonly Group[], width: number, wideOf: (key: Milestone) => number): Sign[] | null {
  const ends = Array.from({ length: LANES }, () => 0)
  const signs: Sign[] = []
  for (const group of groups) {
    const wide = widthOf(group, wideOf)
    const left = Math.max(EDGE, Math.min(group.x - ALONE / 2 - PANE / 2, width - EDGE - wide))
    const lane = ends.findIndex(end => end <= left)
    if (lane < 0 || wide > width - EDGE * 2) return null
    ends[lane] = left + wide + GAP
    signs.push({ ...group, left, width: wide, lane })
  }
  return signs
}

const together = (one: Group, next: Group): Group => ({ firsts: [...one.firsts, ...next.firsts], x: one.x, named: one.named && next.named })

/** Close neighbours on one pane. */
function gathered(firsts: readonly First[], slot: number, nearest: number): Group[] {
  const groups: Group[] = []
  for (const first of firsts) {
    const [x, before] = [riseOf({ slot }, first.stepIndex), groups.at(-1)]
    const one = { firsts: [first], x, named: true }
    if (before && x - before.x < nearest) groups[groups.length - 1] = together(before, one)
    else groups.push(one)
  }
  return groups
}

/** The pane with the most on it loses its names first. */
function shortened(groups: readonly Group[], wideOf: (key: Milestone) => number): Group[] | null {
  const named = groups.filter(group => group.named).sort((one, next) => widthOf(next, wideOf) - widthOf(one, wideOf))[0]
  return named ? groups.map(group => (group === named ? { ...group, named: false } : group)) : null
}

export function signsOf(firsts: readonly First[], slot: number, width: number, wideOf: (key: Milestone) => number): Sign[] {
  for (let nearest = NEAREST; nearest < width; nearest *= 2) {
    let groups: Group[] | null = gathered(firsts, slot, nearest)
    while (groups) {
      const signs = laidOut(groups, width, wideOf)
      if (signs) return signs
      groups = shortened(groups, wideOf)
    }
  }
  return (
    laidOut(
      gathered(firsts, slot, Infinity).map(group => ({ ...group, named: false })),
      width,
      wideOf,
    ) ?? []
  )
}
