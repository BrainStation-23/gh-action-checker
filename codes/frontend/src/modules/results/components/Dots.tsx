// The marks on the move, drawn over the ribbons. To stay light the dots are one canvas, stand still while the page
// scrolls or the figure is out of view, and rest a while after it came into view or the reader last touched it.
import { useEffect, useRef } from 'react'
import { calm } from '@/lib/dom'

const LAP_MS = 15_000
const REST_AFTER_MS = 9000
const SCROLL_REST_MS = 140
const FRAME_MS = 15
const MOST = 1000
/** A dot is this wide at least, and up to so much more. */
const [SIZE, SIZE_MORE] = [2.4, 1.8]
const GOLDEN = 0.618034
type Span = [number, number]
export interface Lane {
  from: Span
  via: Span
  to: Span
  /** its colour before the item and after it */
  hues: readonly [string, string]
  value: number
  lit: boolean
}
interface Dot {
  lane: number
  across: number
  phase: number
  pace: number
  size: number
}
interface Scene {
  lanes: Lane[]
  x: readonly [number, number, number]
  width: number
  height: number
}
type Ink = ReadonlyMap<string, HTMLCanvasElement>

const spread = (index: number) => (index * GOLDEN) % 1
const smooth = (way: number) => way * way * (3 - 2 * way)

function dotsOf(lanes: Lane[]): Dot[] {
  const all = lanes.reduce((sum, lane) => sum + lane.value, 0)
  const density = Math.min(1, MOST / (all || 1))
  let seed = 0
  return lanes.flatMap((lane, index) => {
    const count = Math.round(lane.value * density)
    return Array.from({ length: count }, (_, step) => {
      seed += 1
      return {
        lane: index,
        across: (step + 0.5) / count,
        phase: spread(seed),
        pace: 0.85 + spread(seed * 7) * 0.3,
        size: SIZE + spread(seed * 3) * SIZE_MORE,
      }
    })
  })
}
/** A round dot in one colour, drawn once and copied from then on. The canvas turns the page's colour into a plain one. */
function dotOf(canvas: HTMLCanvasElement, hue: string, ratio: number): HTMLCanvasElement {
  const dot = document.createElement('canvas')
  dot.width = dot.height = Math.ceil((SIZE + SIZE_MORE) * ratio)
  const pen = dot.getContext('2d')
  if (!pen) return dot
  canvas.className = `inked-by ${hue}`
  pen.fillStyle = getComputedStyle(canvas).color
  pen.arc(dot.width / 2, dot.width / 2, dot.width / 2, 0, Math.PI * 2)
  pen.fill()
  return dot
}
const huesOf = (lanes: Lane[]) => [...new Set(lanes.flatMap(lane => lane.hues))]
const inkOf = (canvas: HTMLCanvasElement, lanes: Lane[], ratio: number): Ink =>
  new Map(huesOf(lanes).map(hue => [hue, dotOf(canvas, hue, ratio)]))
function draw(pen: CanvasRenderingContext2D, { lanes, x, width, height }: Scene, dots: Dot[], ink: Ink, clock: number) {
  const [left, middle, right] = x
  const turn = (middle - left) / (right - left)
  pen.clearRect(0, 0, width, height)
  for (const { lane: laneIndex, across, phase, pace, size } of dots) {
    const lane = lanes[laneIndex]
    if (!lane) continue
    const way = (phase + (clock * pace) / LAP_MS) % 1
    const early = way < turn
    const dot = ink.get(lane.hues[early ? 0 : 1])
    if (!dot) continue
    const [start, end] = early ? [lane.from, lane.via] : [lane.via, lane.to]
    const share = smooth(early ? way / turn : (way - turn) / (1 - turn))
    const top = start[0] + (end[0] - start[0]) * share + (start[1] + (end[1] - start[1]) * share) * across
    pen.globalAlpha = Math.min(1, way * 16, (1 - way) * 16) * (lane.lit ? 0.9 : 0.08)
    pen.drawImage(dot, left + (right - left) * way - size / 2, top - size / 2, size, size)
  }
}

export function Dots({ playing, ...scene }: Scene & { playing: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const now = useRef<{ scene: Scene; playing: boolean; clock: number; wake: () => void }>({
    scene,
    playing,
    clock: 0,
    wake: () => undefined,
  })
  const { lanes, width, height } = scene
  const hues = huesOf(lanes).join()

  useEffect(() => {
    now.current.scene = scene
    now.current.playing = playing
    now.current.wake()
  })

  useEffect(() => {
    const node = canvas.current
    const pen = node?.getContext('2d')
    if (!node || !pen) return undefined
    const ratio = Math.min(1.5, window.devicePixelRatio || 1)
    node.width = width * ratio
    node.height = height * ratio
    pen.setTransform(ratio, 0, 0, ratio, 0, 0)
    const state = now.current
    const dots = dotsOf(state.scene.lanes)
    let ink = inkOf(node, state.scene.lanes, ratio)
    let [frame, last, touched, seen, scrolling, timer] = [0, 0, performance.now(), false, false, 0]
    const root = document.documentElement
    const isAwake = (time: number) =>
      state.playing && !root.classList.contains('finding') && seen && !calm() && time - touched < REST_AFTER_MS
    const step = (time: number) => {
      frame = 0
      const awake = isAwake(time)
      const moving = awake && !scrolling
      root.classList.toggle('flowing', awake)
      if (moving && time - last < FRAME_MS) {
        frame = requestAnimationFrame(step)
        return
      }
      if (moving) state.clock += Math.min(50, time - last)
      last = time
      draw(pen, state.scene, dots, ink, state.clock)
      if (moving) frame = requestAnimationFrame(step)
    }
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(step)
    }
    const touch = () => {
      touched = performance.now()
      wake()
    }
    const scrolled = () => {
      scrolling = true
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        scrolling = false
        /* out of sight too: the last step takes the mark for moving off the page */
        wake()
      }, SCROLL_REST_MS)
    }
    state.wake = wake
    const box = node.parentElement
    const sight = new IntersectionObserver(
      ([entry]) => {
        seen = entry?.isIntersecting ?? false
        if (seen) touch()
      },
      { threshold: 0.12 },
    )
    const theme = new MutationObserver(() => {
      ink = inkOf(node, state.scene.lanes, ratio)
      wake()
    })
    sight.observe(node)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] })
    box?.addEventListener('pointermove', touch, { passive: true })
    box?.addEventListener('focusin', touch)
    window.addEventListener('scroll', scrolled, { passive: true })
    wake()
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      sight.disconnect()
      theme.disconnect()
      box?.removeEventListener('pointermove', touch)
      box?.removeEventListener('focusin', touch)
      window.removeEventListener('scroll', scrolled)
      root.classList.remove('flowing')
    }
  }, [lanes.length, hues, width, height])

  return <canvas ref={canvas} aria-hidden="true" />
}
