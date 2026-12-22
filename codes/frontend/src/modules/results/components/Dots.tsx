// The marks on the move, drawn over the ribbons. To stay light the dots are one canvas, stand still while the page
// scrolls or the figure is out of view, and rest a while after the reader last touched the figure.
import { useEffect, useRef } from 'react'
import { calm } from '@/lib/dom'

const LAP_MS = 15_000
const REST_AFTER_MS = 12_000
const SCROLL_REST_MS = 140
const FRAME_MS = 15
const MOST = 1000
const SIZE = 3
const GOLDEN = 0.618034
type Span = [number, number]
export interface Lane {
  from: Span
  via: Span
  to: Span
  outcome: 'earned' | 'lost'
  value: number
  lit: boolean
}
interface Dot {
  lane: number
  across: number
  phase: number
  pace: number
}
interface Scene {
  lanes: Lane[]
  x: readonly [number, number, number]
  width: number
  height: number
}
type Ink = Record<'plain' | Lane['outcome'], string>

const spread = (index: number) => (index * GOLDEN) % 1
const smooth = (way: number) => way * way * (3 - 2 * way)

function dotsOf(lanes: Lane[]): Dot[] {
  const all = lanes.reduce((sum, lane) => sum + lane.value, 0)
  const density = Math.min(1, MOST / (all || 1))
  let seed = 0
  return lanes.flatMap((lane, at) => {
    const count = Math.round(lane.value * density)
    return Array.from({ length: count }, (_, step) => {
      seed += 1
      return { lane: at, across: (step + 0.5) / count, phase: spread(seed), pace: 0.85 + spread(seed * 7) * 0.3 }
    })
  })
}
function inkOf(canvas: HTMLCanvasElement): Ink {
  const css = getComputedStyle(canvas)
  return { plain: css.getPropertyValue('--accent'), earned: css.getPropertyValue('--green'), lost: css.getPropertyValue('--red') }
}
function draw(pen: CanvasRenderingContext2D, { lanes, x, width, height }: Scene, dots: Dot[], ink: Ink, clock: number) {
  const [left, middle, right] = x
  const turn = (middle - left) / (right - left)
  pen.clearRect(0, 0, width, height)
  for (const { lane: at, across, phase, pace } of dots) {
    const lane = lanes[at]
    if (!lane) continue
    const way = (phase + (clock * pace) / LAP_MS) % 1
    const early = way < turn
    const [start, end] = early ? [lane.from, lane.via] : [lane.via, lane.to]
    const share = smooth(early ? way / turn : (way - turn) / (1 - turn))
    const top = start[0] + (end[0] - start[0]) * share + (start[1] + (end[1] - start[1]) * share) * across
    pen.globalAlpha = Math.min(1, way * 16, (1 - way) * 16) * (lane.lit ? 0.85 : 0.08)
    pen.fillStyle = early ? ink.plain : ink[lane.outcome]
    pen.fillRect(left + (right - left) * way - SIZE / 2, top - SIZE / 2, SIZE, SIZE)
  }
}

export function Dots({ playing, ...scene }: Scene & { playing: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const now = useRef({ scene, playing, clock: 0, wake: () => undefined as void })
  const { lanes, width, height } = scene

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
    let ink = inkOf(node)
    let [frame, last, touched, seen, scrolling, timer] = [0, 0, performance.now(), false, false, 0]
    const live = (time: number) => state.playing && seen && !scrolling && !calm() && time - touched < REST_AFTER_MS
    const step = (time: number) => {
      frame = 0
      const moving = live(time)
      document.documentElement.classList.toggle('flowing', moving)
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
        if (seen) touch()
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
      ink = inkOf(node)
      wake()
    })
    sight.observe(node)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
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
      document.documentElement.classList.remove('flowing')
    }
  }, [lanes.length, width, height])

  return <canvas ref={canvas} aria-hidden="true" />
}
