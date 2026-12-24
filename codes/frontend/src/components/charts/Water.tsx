// The water a figure card is filled with, on a canvas. The stylesheet owns its colours: each <i> in the canvas carries one.
// All glasses share one clock. It stands still for those nobody sees and while the page scrolls, slows down when only the
// swell is left, and stops a few seconds after the water was last filled, seen anew or touched.
import { useCallback, useEffect, useRef } from 'react'
import { calm } from '@/lib/dom'
import { isTurning } from '@/lib/router'
import { isScrolling } from '@/lib/scrolled'
import { drop, edgesOf, fillTo, flow, isCalm, makeWater, settle, stir, topOf, type Water as Body } from '@/lib/water'

const PAINTS = ['far', 'light', 'clear', 'skin', 'body', 'deep', 'rim'] as const
type Paints = Readonly<Record<(typeof PAINTS)[number], string>>
interface Glass {
  canvas: HTMLCanvasElement
  pen: CanvasRenderingContext2D
  water: Body
  /** none until the page is laid out */
  paints: Paints | undefined
  drawn: number
  /** when it was last filled, seen anew or touched */
  used: number
  /** how fast its time runs, from 0 at rest to 1 */
  pace: number
}
const DENSEST = 1.5
/** A little under one frame at 60 and at 30 frames a second. */
const [QUICK, SLOW] = [14, 30]
const REST_MS = 2500
/** Water does not stop at once, and does not start at once either. */
const EASE_MS = 600
/** Where the words of the card stand, from its top: there the edge of the surface keeps to the free side of the card. */
const WORDS = { from: 6, to: 118, fade: 10 }
/** How far under the surface the light reaches. */
const LIT = 26
/** Two moves further apart than this are not one push. */
const ONE_PUSH = 100
const FAR_JUMP = 40

const seen = new Set<Glass>()
const glasses = new Set<Glass>()
let frame = 0

function paintsOf(canvas: HTMLCanvasElement): Paints {
  const colours = [...canvas.children].map(one => getComputedStyle(one).color)
  const colourOf = (name: (typeof PAINTS)[number]) => colours[PAINTS.indexOf(name)] ?? 'transparent'
  return {
    far: colourOf('far'),
    light: colourOf('light'),
    clear: colourOf('clear'),
    skin: colourOf('skin'),
    body: colourOf('body'),
    deep: colourOf('deep'),
    rim: colourOf('rim'),
  }
}

/** A smooth line through the columns, from the left or from the right. */
function trace(pen: CanvasRenderingContext2D, heights: Float32Array, gap: number, back = false): void {
  const last = heights.length - 1
  const columnOf = (place: number) => (back ? last - place : place)
  const y = (place: number) => heights[columnOf(place)] ?? 0
  pen.lineTo(columnOf(0) * gap, y(0))
  for (let place = 1; place < last; place++)
    pen.quadraticCurveTo(
      columnOf(place) * gap,
      y(place),
      ((columnOf(place) + columnOf(place + 1)) / 2) * gap,
      (y(place) + y(place + 1)) / 2,
    )
  pen.lineTo(columnOf(last) * gap, y(last))
}

function draw({ pen, water, paints }: Glass): void {
  const { width, height, gap } = water
  pen.clearRect(0, 0, width, height)
  if (!paints || water.level < 0.002) return
  const { near, far } = edgesOf(water)
  const top = topOf(water)
  const fillUnder = (heights: Float32Array, paint: string | CanvasGradient) => {
    pen.beginPath()
    pen.moveTo(0, height)
    trace(pen, heights, gap)
    pen.lineTo(width, height)
    pen.fillStyle = paint
    pen.fill()
  }
  fillUnder(far, paints.far)

  // the surface itself, between its two edges, catches the light at both walls
  const sheen = pen.createLinearGradient(0, 0, width, 0)
  sheen.addColorStop(0, paints.light)
  sheen.addColorStop(0.5, paints.clear)
  sheen.addColorStop(1, paints.light)
  pen.beginPath()
  pen.moveTo(0, far[0] ?? 0)
  trace(pen, far, gap)
  trace(pen, near, gap, true)
  pen.fillStyle = sheen
  pen.fill()

  const body = pen.createLinearGradient(0, top - 8, 0, height)
  body.addColorStop(0, paints.skin)
  body.addColorStop(Math.min(0.9, LIT / Math.max(LIT, height - top + 8)), paints.body)
  body.addColorStop(1, paints.deep)
  fillUnder(near, body)

  pen.beginPath()
  pen.moveTo(0, near[0] ?? 0)
  trace(pen, near, gap)
  pen.lineWidth = 1.5
  const behind = Math.min(1, Math.max(0, Math.min(top - WORDS.from, WORDS.to - top) / WORDS.fade))
  pen.globalAlpha = 1 - behind
  pen.strokeStyle = paints.rim
  pen.stroke()
  if (behind) {
    const aside = pen.createLinearGradient(0, 0, width, 0)
    aside.addColorStop(0.45, paints.clear)
    aside.addColorStop(0.85, paints.rim)
    pen.globalAlpha = behind
    pen.strokeStyle = aside
    pen.stroke()
  }
  pen.globalAlpha = 1
}

const isUsed = ({ used, water }: Glass, now: number) => now - used < REST_MS || !isCalm(water)

function advance(glass: Glass, now: number): void {
  const spent = now - glass.drawn
  if (spent < (isCalm(glass.water) ? SLOW : QUICK)) return
  glass.drawn = now
  glass.pace += ((isUsed(glass, now) ? 1 : 0) - glass.pace) * (1 - Math.exp(-spent / EASE_MS))
  flow(glass.water, (spent / 1000) * glass.pace)
  draw(glass)
}
function turn(now: number): void {
  const isHeld = isScrolling(now) || isTurning()
  if (!isHeld) for (const glass of seen) advance(glass, now)
  const goesOn = [...seen].some(glass => glass.pace > 0.02 || isUsed(glass, now))
  frame = goesOn ? requestAnimationFrame(turn) : 0
}
function wake(glass: Glass): void {
  if (!seen.has(glass)) return
  glass.used = performance.now()
  if (frame) return
  for (const one of seen) one.drawn = glass.used
  frame = requestAnimationFrame(turn)
}
function look(glass: Glass, isSeen: boolean): void {
  if (!isSeen) {
    seen.delete(glass)
    return
  }
  seen.add(glass)
  wake(glass)
}

/** The other theme has other colours. */
let themes: MutationObserver | undefined
function keepPaints(): void {
  themes ??= new MutationObserver(() => {
    for (const glass of glasses) {
      if (!glass.paints) continue
      glass.paints = paintsOf(glass.canvas)
      draw(glass)
    }
  })
  themes.observe(document.documentElement, { attributeFilter: ['data-theme'] })
}

/** The pointer pushes the water of the card it crosses; a press lets a drop fall. */
function listen(glass: Glass, card: HTMLElement): () => void {
  const { water, canvas } = glass
  let [x, y, movedAt] = [0, 0, 0]
  const placeOf = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    return [event.clientX - box.left, event.clientY - box.top] as const
  }
  const move = (event: PointerEvent) => {
    const [toX, toY] = placeOf(event)
    const [across, down] = [toX - x, toY - y]
    const isPush = event.timeStamp - movedAt < ONE_PUSH && Math.abs(across) < FAR_JUMP
    ;[x, y, movedAt] = [toX, toY, event.timeStamp]
    if (isPush) stir(water, toX, toY, across, down)
    wake(glass)
  }
  const press = (event: PointerEvent) => {
    drop(water, placeOf(event)[0])
    wake(glass)
  }
  card.addEventListener('pointermove', move, { passive: true })
  card.addEventListener('pointerdown', press, { passive: true })
  return () => {
    card.removeEventListener('pointermove', move)
    card.removeEventListener('pointerdown', press)
  }
}

function fit(glass: Glass): void {
  const { canvas, pen, water } = glass
  const [width, height, dense] = [canvas.clientWidth, canvas.clientHeight, Math.min(DENSEST, devicePixelRatio)]
  if (width === water.width && height === water.height) return
  canvas.width = Math.round(width * dense)
  canvas.height = Math.round(height * dense)
  pen.setTransform(dense, 0, 0, dense, 0, 0)
  const { level, goal, pour, seconds } = water
  Object.assign(water, makeWater(width, height, seconds), { level, goal, pour })
}

/** The page is laid out by now: the glass takes its colours and its size, and the water comes in with a wave. */
function begin(glass: Glass): void {
  const { goal } = glass.water
  glass.paints = paintsOf(glass.canvas)
  fit(glass)
  glass.water.goal = 0
  fillTo(glass.water, goal)
  if (calm()) settle(glass.water)
}

function open(canvas: HTMLCanvasElement, share: number): { glass: Glass; close: () => void } | undefined {
  const [pen, card] = [canvas.getContext('2d'), canvas.parentElement]
  if (!pen || !card) return undefined
  const glass: Glass = { canvas, pen, water: makeWater(1, 1, Math.random() * 60), paints: undefined, drawn: 0, used: 0, pace: 1 }
  fillTo(glass.water, share)
  glasses.add(glass)
  keepPaints()
  const still = calm()
  const sizes = new ResizeObserver(() => {
    if (glass.paints) fit(glass)
    else begin(glass)
    draw(glass)
  })
  sizes.observe(canvas)
  const eye = new IntersectionObserver(entries => {
    look(glass, entries.at(-1)?.isIntersecting ?? false)
  })
  if (!still) eye.observe(canvas)
  const deaf = still ? undefined : listen(glass, card)
  return {
    glass,
    close: () => {
      sizes.disconnect()
      eye.disconnect()
      deaf?.()
      seen.delete(glass)
      glasses.delete(glass)
    },
  }
}

export function Water({ share }: { share: number }) {
  const glass = useRef<Glass>(undefined)
  const first = useRef(share)
  const watch = useCallback((canvas: HTMLCanvasElement | null) => {
    const opened = canvas ? open(canvas, first.current) : undefined
    glass.current = opened?.glass
    return opened?.close
  }, [])
  useEffect(() => {
    first.current = share
    if (!glass.current) return
    fillTo(glass.current.water, share)
    wake(glass.current)
    if (!calm()) return
    settle(glass.current.water)
    draw(glass.current)
  }, [share])
  return (
    <canvas ref={watch} className="water" aria-hidden="true">
      {PAINTS.map(paint => (
        <i key={paint} data-paint={paint} />
      ))}
    </canvas>
  )
}
