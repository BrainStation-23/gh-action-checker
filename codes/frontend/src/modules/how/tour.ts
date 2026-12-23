// A walk through the stops of a run: which one is open, which of its parts is being told, and the clock that moves it on.
import { useEffect, useMemo, useState } from 'react'
import { calm } from '@/lib/dom'
import type { How } from '@/lib/dto'
import { useRoute } from '@/lib/router'

const SPEEDS = [1, 2, 0.5]
/** How long one part is told, and how much longer the first one while the commit is still on its way. */
const [PART_MS, WAY_MS] = [2100, 1000]

interface State {
  /** the stop the address asked for when this one was opened: a new address opens another */
  asked: string
  open: string
  /** the part that is told */
  part: number
  playing: boolean
  /** a run is under way, so what comes later is not there yet */
  begun: boolean
  /** goes up with every stop that is driven to, so the drive starts again */
  trip: number
}
export interface Tour extends Omit<State, 'asked'> {
  order: readonly string[]
  index: number
  speed: number
  play: () => void
  go: (key: string) => void
  tell: (part: number) => void
  step: (distance: number) => void
  faster: () => void
}

export function useTour(how: How, order: readonly string[]): Tour {
  const { query } = useRoute()
  const asked = query.get('stop') ?? ''
  const first = order[0] ?? ''
  const [state, setState] = useState<State>({ asked, open: asked, part: 0, playing: false, begun: false, trip: 0 })
  const [speed, setSpeed] = useState(1)
  const wanted = state.asked === asked ? state.open : asked
  const open = order.includes(wanted) ? wanted : first
  const index = order.indexOf(open)
  const parts = how.stops[open]?.parts.length ?? 0
  const { part, playing, begun, trip } = state

  useEffect(() => {
    if (!playing) return
    const wait = PART_MS + (part === 0 && !calm() ? WAY_MS : 0)
    const next = order[index + 1]
    const timer = window.setTimeout(() => {
      setState(one => {
        if (part < parts - 1) return { ...one, part: part + 1 }
        if (next) return { ...one, open: next, part: 0, trip: one.trip + 1 }
        return { ...one, playing: false, begun: false }
      })
    }, wait / speed)
    return () => {
      window.clearTimeout(timer)
    }
  }, [playing, part, parts, index, order, speed])

  return useMemo(() => {
    const go = (key: string) => {
      setState(one => ({ ...one, asked, open: key, part: 0, playing: false, trip: one.trip + 1 }))
    }
    return {
      ...{ order, open, index, part, playing, begun, trip, speed, go },
      play() {
        setState(one => {
          if (one.playing) return { ...one, playing: false }
          const again = !one.begun || (index === order.length - 1 && part === parts - 1)
          return again
            ? { asked, open: first, part: 0, playing: true, begun: true, trip: one.trip + 1 }
            : { ...one, asked, open, playing: true }
        })
      },
      tell(next: number) {
        setState(one => ({ ...one, asked, open, part: next, playing: false }))
      },
      step(distance: number) {
        const next = order[index + distance]
        if (next) go(next)
      },
      faster() {
        setSpeed(one => SPEEDS[(SPEEDS.indexOf(one) + 1) % SPEEDS.length] ?? 1)
      },
    }
  }, [asked, first, order, open, index, part, parts, playing, begun, trip, speed])
}
