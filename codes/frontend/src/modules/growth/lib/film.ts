// The film of a repo: where the reader stands between its first commit and its last. The picture moves it frame by frame,
// the page follows step by step.
export interface Film {
  count: number
  watch: (tell: () => void) => () => void
  /** the step the page shows */
  step: () => number
  isPlaying: () => boolean
  /** between two steps while it moves; -1 is before the first commit */
  place: () => number
  /** from here to the end, or all over again from there; `seconds` when it should not take its usual time */
  play: (seconds?: number) => void
  pause: () => void
  /** The picture has come into sight: the opening runs, once. */
  arrive: () => void
  /** Nobody looks any more: the opening ends, a film the reader began waits. */
  leave: () => void
  to: (step: number) => void
  /** Moves on by so much time; false when it already stands where it should. */
  advance: (seconds: number, now: number, still: boolean) => boolean
}

const within = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value))
/** Seconds: the shortest film, the longest, and what one commit gets in between. */
const [SHORTEST, LONGEST, EACH] = [3.5, 22, 0.42]
/** The page is told this often at most while the film runs. */
const TELL_MS = 72
const GLIDE = 13
/** A place nearer to its goal than this share of the picture has arrived. */
const ARRIVED = 0.0008

const openingSeconds = (count: number) => within(count * 0.16, 1.4, 3.2)

/** `start` null: from nothing to the last commit by itself, as soon as somebody looks. */
export function makeFilm(count: number, start: number | null): Film {
  const last = count - 1
  const watchers = new Set<() => void>()
  const stepOf = (place: number) => within(Math.ceil(place - 0.01), 0, last)
  let [place, goal, pace, toldAt] = [start ?? -1, start ?? -1, 0, 0]
  let shown = stepOf(place)
  let opening: 'waits' | 'runs' | 'over' = start === null ? 'waits' : 'over'
  const tell = () => {
    shown = pace ? stepOf(place) : goal
    for (const one of watchers) one()
  }
  return {
    count,
    watch(one) {
      watchers.add(one)
      return () => {
        watchers.delete(one)
      }
    },
    step: () => shown,
    isPlaying: () => pace > 0,
    place: () => place,
    play(seconds) {
      if (place > last - 0.01) place = -1
      goal = last
      opening = seconds === undefined ? 'over' : 'runs'
      pace = count / (seconds ?? within(count * EACH, SHORTEST, LONGEST))
      tell()
    },
    pause() {
      goal = pace ? stepOf(place) : goal
      pace = 0
      tell()
    },
    arrive() {
      if (opening === 'waits') this.play(openingSeconds(count))
    },
    leave() {
      if (!pace) return
      if (opening === 'runs') this.to(last)
      else this.pause()
    },
    to(step) {
      opening = 'over'
      pace = 0
      goal = within(step, 0, last)
      tell()
    },
    advance(seconds, now, still) {
      if (place === goal) return false
      const near = still || Math.abs(goal - place) < ARRIVED * count
      if (pace) place = Math.min(goal, place + pace * seconds)
      else place = near ? goal : place + (goal - place) * (1 - Math.exp(-GLIDE * seconds))
      if (pace && place === goal) {
        pace = 0
        tell()
      } else if (pace && stepOf(place) !== shown && now - toldAt > TELL_MS) {
        toldAt = now
        tell()
      }
      return true
    },
  }
}
