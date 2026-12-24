// Values on their way: a chart that is given other ones goes there from where it stands on the screen, and turns at once
// when they change again on the way.
import { useEffect, useState } from 'react'
import { calm } from '@/lib/dom'

type Values = Readonly<Record<string, number>>

const GLIDE_MS = 280
/** Starts at once and comes to rest softly, never past its goal. */
const ease = (part: number) => 1 - (1 - part) ** 4
const isSame = (one: Values, two: Values) =>
  Object.keys(one).length === Object.keys(two).length && Object.entries(one).every(([key, value]) => two[key] === value)
const between = (from: Values, to: Values, went: number): Values =>
  Object.fromEntries(Object.entries(to).map(([key, value]) => [key, (from[key] ?? 0) + (value - (from[key] ?? 0)) * went]))

function makeGlide(first: Values) {
  let [shown, goal, frame] = [first, first, 0]
  return {
    aim: (next: Values, tell: (now: Values) => void) => {
      if (isSame(next, goal)) return
      cancelAnimationFrame(frame)
      goal = next
      const [from, start] = [shown, performance.now()]
      const step = (now: number) => {
        const part = calm() ? 1 : Math.min(1, Math.max(0, now - start) / GLIDE_MS)
        shown = part < 1 ? between(from, next, ease(part)) : next
        tell(shown)
        if (part < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    },
    stop: () => {
      cancelAnimationFrame(frame)
      goal = shown
    },
  }
}

/** The values as they are drawn now. One that is new grows from nothing; one that is gone is gone at once. */
export function useGlide(goal: Values): Values {
  const [glide] = useState(() => makeGlide(goal))
  const [shown, setShown] = useState(goal)
  useEffect(() => {
    glide.aim(goal, setShown)
  }, [glide, goal])
  useEffect(() => glide.stop, [glide])
  return Object.fromEntries(Object.keys(goal).map(key => [key, shown[key] ?? 0]))
}
/** The same for one value. */
export const useGliding = (value: number): number => useGlide({ value }).value ?? value
