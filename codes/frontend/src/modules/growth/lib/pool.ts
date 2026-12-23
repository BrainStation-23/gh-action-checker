// The moving picture: one clock for the film, the waves and the drawing. It stops when nobody looks and when nothing has
// happened for a while.
import type { Size } from '@/lib/geometry'
import { calm } from '@/lib/dom'
import { isTurning } from '@/lib/router'
import { isScrolling } from '@/lib/scrolled'
import { drop, edgesOf, flow, isCalm, makeWater, stir, topOf, type Water } from '@/lib/water'
import { drawWater, TONES, type Paints, type Tone } from '@/modules/growth/lib/draw'
import type { Film } from '@/modules/growth/lib/film'
import { heightAt, STACK, type Scene } from '@/modules/growth/lib/scene'

export interface Shown {
  box: Size
  scene: Scene
  /** where the water after the lock date begins; none: past the right wall */
  lock: number
  /** commits that brought something for the first time: a drop falls there */
  firsts: ReadonlySet<number>
}
export interface Pool {
  show: (next: Shown) => void
  /** The pointer goes through the water. */
  push: (x: number, y: number, across: number) => void
  wake: () => void
  close: () => void
}
interface State {
  canvas: HTMLCanvasElement
  pen: CanvasRenderingContext2D
  ghost: HTMLCanvasElement
  paints: Paints
  water: Water
  shown: Shown
  /** as drawn now: glides to what the scene says */
  tops: Float32Array[]
  /** the picture of what is still to come has to be drawn again */
  stale: boolean
}

const DENSEST = 2
/** Frames of a calm surface are this far apart, in ms. */
const SLOW = 30
const REST_MS = 8000
const LONGEST = 0.05
/** How much of the picture shows where the film has not come yet, and how much of what is late is taken away. */
const [TO_COME, LATE] = [0.3, 0.5]
const SETTLE = 10
const MOST_PUSH = 14

/** How many columns the water of this width has. */
export const columnsOf = (width: number) => makeWater(Math.max(1, width), 1, 0).rise.length

function paintsOf(canvas: HTMLCanvasElement): Paints {
  const colours = [...canvas.children].map(one => getComputedStyle(one).color)
  const coloursOf = (tone: Tone) => colours.slice(TONES.indexOf(tone) * STACK.length, (TONES.indexOf(tone) + 1) * STACK.length)
  return { far: coloursOf('far'), skin: coloursOf('skin'), body: coloursOf('body'), deep: coloursOf('deep') }
}

/** Every layer comes closer to where it belongs; false when all are there. */
function glide(tops: Float32Array[], goals: readonly Float32Array[], share: number): boolean {
  let moves = false
  goals.forEach((goal, layer) => {
    const row = tops[layer]
    if (!row) return
    goal.forEach((up, column) => {
      const way = up - (row[column] ?? 0)
      const there = Math.abs(way) < 0.3
      row[column] = there ? up : (row[column] ?? 0) + way * share
      moves ||= !there
    })
  })
  return moves
}

function wavesOf(water: Water) {
  const [edges, top] = [edgesOf(water), topOf(water)]
  return { near: edges.near.map(y => top - y), far: edges.far.map(y => top - y) }
}

function drawGhost({ ghost, paints, shown, tops }: State, dense: number): void {
  const pen = ghost.getContext('2d')
  if (!pen) return
  const { width, height } = shown.box
  pen.setTransform(dense, 0, 0, dense, 0, 0)
  pen.clearRect(0, 0, width, height)
  drawWater(pen, { width, height, tops, waves: null, front: width * 2 }, paints, shown.scene.sky)
}

function draw(state: State, front: number, still: boolean): ReturnType<typeof wavesOf> | null {
  const { pen, shown, tops, paints, water, canvas, ghost } = state
  const { width, height } = shown.box
  const dense = canvas.width / width
  if (state.stale) drawGhost(state, dense)
  state.stale = false
  const waves = still ? null : wavesOf(water)
  pen.setTransform(dense, 0, 0, dense, 0, 0)
  pen.clearRect(0, 0, width, height)
  drawWater(pen, { width, height, tops, waves, front }, paints, shown.scene.sky)
  if (shown.lock < width) {
    pen.globalCompositeOperation = 'destination-out'
    pen.fillStyle = `rgb(0 0 0 / ${LATE})`
    pen.fillRect(shown.lock, 0, width - shown.lock, height)
  }
  if (front < width) {
    pen.globalCompositeOperation = 'destination-over'
    pen.globalAlpha = TO_COME
    pen.drawImage(ghost, 0, 0, width, height)
    pen.globalAlpha = 1
  }
  pen.globalCompositeOperation = 'source-over'
  return waves
}

function fit(state: State, { width, height }: Size): void {
  const dense = Math.min(DENSEST, devicePixelRatio)
  for (const one of [state.canvas, state.ghost]) {
    one.width = Math.round(width * dense)
    one.height = Math.round(height * dense)
  }
  state.water = Object.assign(makeWater(width, height, state.water.seconds), { level: 1, goal: 1 })
}

export function openPool(
  canvas: HTMLCanvasElement,
  film: Film,
  first: Shown,
  follow: (x: number, y: number, width: number) => void,
): Pool | undefined {
  const pen = canvas.getContext('2d')
  if (!pen) return undefined
  const still = calm()
  const water = makeWater(1, 1, Math.random() * 60)
  const ghost = document.createElement('canvas')
  const state: State = {
    canvas,
    pen,
    ghost,
    water,
    paints: paintsOf(canvas),
    shown: first,
    tops: first.scene.tops.map(row => row.slice()),
    stale: true,
  }
  fit(state, first.box)
  let [frame, drawn, used, stepIndex, isSeen] = [0, performance.now(), performance.now(), film.step(), false]

  const ripple = () => {
    const now = Math.min(film.count - 1, Math.max(0, Math.ceil(film.place() - 0.01)))
    if (now === stepIndex) return
    const { scene, firsts } = state.shown
    const x = now * scene.slot
    if (firsts.has(now)) drop(state.water, x + scene.slot / 2)
    else stir(state.water, x, topOf(state.water) + 8, now > stepIndex ? 5 : -5, 0)
    stepIndex = now
  }
  const paint = () => {
    const { box, scene } = state.shown
    const x = ((still ? film.step() : film.place()) + 1) * scene.slot
    const waves = draw(state, x, still)
    const up = heightAt({ ...scene, tops: state.tops }, x, box.width)
    const column = Math.round((Math.min(box.width, Math.max(0, x)) / box.width) * ((waves?.near.length ?? 1) - 1))
    follow(x, box.height - up - (waves?.near[column] ?? 0) * Math.min(1, up / 16), box.width)
  }
  const turn = (now: number) => {
    frame = 0
    const busy = film.isPlaying() || film.place() !== film.step() || state.stale
    const waits = !busy && (isScrolling(now) || (isCalm(state.water) && now - drawn < SLOW))
    if (waits || isTurning()) {
      run()
      return
    }
    const spent = Math.min(LONGEST, (now - drawn) / 1000)
    drawn = now
    const moved = film.advance(spent, now, still)
    const settles = glide(state.tops, state.shown.scene.tops, still ? 1 : 1 - Math.exp(-SETTLE * spent))
    state.stale ||= settles
    if (moved || settles) used = now
    if (moved && !still) ripple()
    if (!still) flow(state.water, spent)
    paint()
    if (moved || settles || (!still && now - used < REST_MS)) run()
  }
  const run = () => {
    if (isSeen) frame ||= requestAnimationFrame(turn)
  }
  const wake = () => {
    used = performance.now()
    if (!frame) drawn = used
    run()
  }

  const eye = new IntersectionObserver(entries => {
    isSeen = entries.at(-1)?.isIntersecting ?? false
    if (isSeen) {
      film.arrive()
      wake()
    } else film.leave()
  })
  eye.observe(canvas)
  const themes = new MutationObserver(() => {
    state.paints = paintsOf(canvas)
    state.stale = true
    paint()
  })
  themes.observe(document.documentElement, { attributeFilter: ['data-theme'] })
  const deaf = film.watch(wake)
  paint()
  return {
    show(next) {
      const { box } = state.shown
      const sized = next.box.width !== box.width || next.box.height !== box.height
      state.shown = next
      if (sized) fit(state, next.box)
      if (sized) state.tops = next.scene.tops.map(row => row.slice())
      state.stale = true
      if (sized) paint()
      wake()
    },
    push(x, y, across) {
      if (still) return
      const surface = state.shown.box.height - heightAt(state.shown.scene, x, state.shown.box.width)
      const way = Math.max(-MOST_PUSH, Math.min(MOST_PUSH, across))
      stir(state.water, x, topOf(state.water) + (y - surface), way, 0)
      wake()
    },
    wake,
    close() {
      isSeen = false
      cancelAnimationFrame(frame)
      eye.disconnect()
      themes.disconnect()
      deaf()
    },
  }
}
