// Water in a glass, seen from the side. Its surface is a row of columns that pull on each other, so a push runs along it,
// meets the wall and comes back. Under that lies a slow swell of three waves that never line up twice. No drawing here.
export interface Water {
  width: number
  height: number
  /** how far apart two columns stand */
  gap: number
  /** 0 to 1, now, and where it is going */
  level: number
  goal: number
  pour: number
  seconds: number
  /** each column over the level, and its speed */
  rise: Float32Array
  speed: Float32Array
}
/** Height, waves a pixel, waves a second, start. */
type Wave = readonly [tall: number, tight: number, fast: number, start: number]

const GAP = 5
/** How fast a ripple runs, how soon the water rests, how fast a sharp edge is rubbed out. */
const [RUN, REST, RUB] = [300, 1.7, 260]
/** The spring the level rises on: slow, with one soft swing past its goal. */
const [PULL, HOLD] = [14, 5.8]
const STEP = 1 / 120
const LONGEST = 0.05
/** A full glass stops a little under its rim, so its surface still shows; a trace is a puddle, not a line. */
const [BRIM, LEAST] = [0.9, 0.05]
const STEEPEST = 13
/** Water climbs the glass a little where it touches it. */
const [CLIMB, REACH] = [3.4, 6]
/** Less water than this makes smaller waves. */
const DEEP = 16
const NEAR: readonly Wave[] = [
  [3.6, 0.0305, 1.12, 0],
  [2.1, 0.0523, -1.47, 1.9],
  [0.8, 0.0897, 1.93, 4.1],
]
const FAR: readonly Wave[] = [
  [4.2, 0.0262, -0.96, 2.4],
  [2.4, 0.0471, 1.31, 0.6],
  [0.8, 0.081, -1.8, 5.2],
]
/** The far edge of the surface stands higher on the screen, and feels less of a push. */
const [LIFT, FELT] = [6, 0.6]

const bell = (away: number) => Math.exp((-away * away) / 2)
const within = (value: number, most: number) => Math.max(-most, Math.min(most, value))

export function makeWater(width: number, height: number, seconds: number): Water {
  const count = Math.max(2, Math.ceil(width / GAP) + 1)
  const [rise, speed] = [new Float32Array(count), new Float32Array(count)]
  return { width, height, gap: width / (count - 1), level: 0, goal: 0, pour: 0, seconds, rise, speed }
}

const deepOf = ({ height, level }: Water) => height * BRIM * level
export const topOf = (water: Water) => water.height - deepOf(water)

function push(water: Water, pushAt: (x: number) => number): void {
  water.speed.forEach((speed, index) => {
    water.speed[index] = speed + pushAt(index * water.gap)
  })
}

/** A new level comes in from the left, and the whole glass swings with it. */
export function fillTo(water: Water, share: number): void {
  const goal = share > 0 ? Math.max(LEAST, Math.min(1, share)) : 0
  const change = (goal - water.goal) * water.height * 0.95
  water.goal = goal
  push(water, x => change * Math.cos((Math.PI * x) / water.width))
}

/** Something drawn through the water: it piles up ahead and sinks behind. Over the water it is only a breath. */
export function stir(water: Water, x: number, y: number, across: number, down: number): void {
  const over = topOf(water) - y
  const felt = over < 0 ? 1 : Math.max(0.2, 1 - over / 70)
  const cut = Math.max(0, 1 - Math.abs(over) / 26)
  push(water, column => {
    const away = (column - x) / 24
    return (across * 7 * felt * away - down * 7 * cut) * bell(away)
  })
}

export const drop = (water: Water, x: number): void => {
  push(water, column => -520 * bell((column - x) / 12))
}

function step(water: Water): void {
  const { rise, speed, gap } = water
  const last = rise.length - 1
  const [pull, rub] = [(RUN / gap) ** 2, RUB / gap ** 2]
  const bend = (row: Float32Array, index: number) =>
    (row[Math.max(0, index - 1)] ?? 0) + (row[Math.min(last, index + 1)] ?? 0) - 2 * (row[index] ?? 0)
  for (let index = 0; index <= last; index++) {
    const now = speed[index] ?? 0
    speed[index] = now + (bend(rise, index) * pull + bend(speed, index) * rub - now * REST) * STEP
  }
  let sum = 0
  for (let index = 0; index <= last; index++) {
    rise[index] = (rise[index] ?? 0) + (speed[index] ?? 0) * STEP
    sum += rise[index] ?? 0
  }
  // no push makes more water than there is
  const [mean, most] = [sum / rise.length, Math.min(STEEPEST, deepOf(water) * 0.8)]
  for (let index = 0; index <= last; index++) rise[index] = within((rise[index] ?? 0) - mean, most)
  water.pour += ((water.goal - water.level) * PULL - water.pour * HOLD) * STEP
  water.level += water.pour * STEP
  water.seconds += STEP
}

export function flow(water: Water, seconds: number): void {
  for (let left = Math.min(LONGEST, seconds); left > 0; left -= STEP) step(water)
}

/** As it will stand when nothing moves any more. */
export function settle(water: Water): void {
  water.level = water.goal
  water.pour = 0
  water.rise.fill(0)
  water.speed.fill(0)
}

/** Nothing but the swell is left. */
export const isCalm = ({ goal, level, pour, speed }: Water): boolean =>
  Math.abs(goal - level) < 0.002 && Math.abs(pour) < 0.004 && speed.every(one => Math.abs(one) < 3)

function edge(water: Water, waves: readonly Wave[], lift: number, felt: number): Float32Array {
  const { rise, gap, width, seconds } = water
  const [size, top] = [Math.min(1, deepOf(water) / DEEP), topOf(water)]
  return rise.map((push, index) => {
    const x = index * gap
    const swell = waves.reduce((sum, [tall, tight, fast, start]) => sum + tall * Math.sin(tight * x - fast * seconds + start), 0)
    const climb = CLIMB * (Math.exp(-x / REACH) + Math.exp((x - width) / REACH))
    return top - size * (swell + climb + lift) - push * felt
  })
}

/** The near and the far edge of the surface, as heights from the top. */
export const edgesOf = (water: Water) => ({ near: edge(water, NEAR, 0, 1), far: edge(water, FAR, LIFT, FELT) })
