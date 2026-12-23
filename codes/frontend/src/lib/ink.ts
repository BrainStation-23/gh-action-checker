// The grey shapes of something still on its way, painted by one layer that lies over the page's own cards: every box
// marked data-bone and every line of a text marked data-lines is a hole in it, so one band of light crosses them all.
import { calm } from '@/lib/dom'

/** how thick the bar of a line is, as a part of the size of its letters */
const THICK = 0.68
const LINE_ROUND_PX = 7
/** one turn of the light: @keyframes shimmer and breathe in styles/ink.css */
const TURN_MS = 1900
const MELT_MS = 280
/** longer than anything on a page takes to come in */
const STANDING_MS = 900

/** What is melting away, by the name of its layer. */
const melting = new Map<string, HTMLElement>()

const px = (value: number) => Math.round(value * 10) / 10

function box(x: number, y: number, width: number, height: number, round: number): string {
  const r = px(Math.min(round, width / 2, height / 2))
  const [across, down] = [px(width - 2 * r), px(height - 2 * r)]
  const corner = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`
  return `M${px(x + r)} ${px(y)}h${across}${corner(r, r)}v${down}${corner(-r, r)}h${-across}${corner(-r, -r)}v${-down}${corner(r, -r)}z`
}
/* The way round decides: a shape inside another that runs against it is a hole. */
function oval(x: number, y: number, wide: number, tall: number, way: 0 | 1): string {
  const half = (dx: number) => `a${px(wide)} ${px(tall)} 0 1 ${way} ${px(dx)} 0`
  return `M${px(x - wide)} ${px(y)}${half(2 * wide)}${half(-2 * wide)}z`
}

/** A list that scrolls (data-cut) cuts off what stands outside it. */
function seen(node: Element, at: DOMRect): DOMRect {
  const list = node.closest('[data-cut]')?.getBoundingClientRect()
  if (!list) return at
  const [left, top] = [Math.max(at.left, list.left), Math.max(at.top, list.top)]
  return new DOMRect(left, top, Math.max(0, Math.min(at.right, list.right) - left), Math.max(0, Math.min(at.bottom, list.bottom) - top))
}

/** A bone as wide as its own box, with that box's corners; data-hole makes a ring of it, the number is the hole's share. */
function boneOf(node: HTMLElement, from: DOMRect): string {
  const at = seen(node, node.getBoundingClientRect())
  if (at.width < 1 || at.height < 1) return ''
  const [x, y] = [at.left - from.left, at.top - from.top]
  const hole = Number(node.dataset.hole)
  if (hole) {
    const [wide, tall] = [at.width / 2, at.height / 2]
    return oval(x + wide, y + tall, wide, tall, 1) + oval(x + wide, y + tall, wide * hole, tall * hole, 0)
  }
  const corner = getComputedStyle(node).borderTopLeftRadius
  const round = corner.includes('%') ? (parseFloat(corner) / 100) * at.width : parseFloat(corner)
  return box(x, y, at.width, at.height, round)
}

function linesOf(node: HTMLElement, from: DOMRect): string {
  /* words kept for a screen reader only */
  if (node.offsetWidth < 2) return ''
  const thick = parseFloat(getComputedStyle(node).fontSize) * THICK
  const text = document.createRange()
  text.selectNodeContents(node)
  return Array.from(text.getClientRects(), whole => {
    const line = seen(node, whole)
    if (line.width < 1) return ''
    return box(line.left - from.left, (line.top + line.bottom - thick) / 2 - from.top, line.width, thick, LINE_ROUND_PX)
  }).join('')
}

/** What stands above the page has a layer of its own, and those shapes are not drawn twice. */
function shapeOf(host: Element, from: DOMRect): string {
  return Array.from(host.querySelectorAll<HTMLElement>('[data-bone], [data-lines]'))
    .filter(node => node.closest('.bones') === host)
    .map(node => ('lines' in node.dataset ? linesOf(node, from) : boneOf(node, from)))
    .join('')
}

/* One light for the whole screen: it is where the clock says, however far in and however late a layer starts. */
const follow = (layer: HTMLElement) => {
  layer.style.setProperty('--ago', `${-Math.round(performance.now() % TURN_MS)}ms`)
}

/** For a bone that stands alone: the one light crosses it when it crosses its place on the screen. */
export function inStep(bone: HTMLElement | null): void {
  if (!bone) return
  const { left } = bone.getBoundingClientRect()
  /* a table has many of them: all are measured before the first is written on */
  queueMicrotask(() => {
    bone.style.setProperty('--x', `${px(left)}px`)
    follow(bone)
  })
}

let standing = 0
/** What takes the place of a shape is already there, so it does not come in once more (styles/ink.css). */
function stand(): void {
  const { classList } = document.documentElement
  classList.add('standing')
  clearTimeout(standing)
  standing = window.setTimeout(() => {
    classList.remove('standing')
  }, STANDING_MS)
}

/** The real thing is there: what is under the shapes shows through them at once, and they go. */
function melt(layer: HTMLElement): void {
  stand()
  const { top, left, width, height } = layer.getBoundingClientRect()
  if (calm() || !width || top > window.innerHeight) return
  const last = layer.cloneNode() as HTMLElement
  Object.assign(last.style, {
    inset: 'auto',
    top: `${top + scrollY}px`,
    left: `${left + scrollX}px`,
    width: `${width}px`,
    height: `${height}px`,
  })
  follow(last)
  document.body.append(last)
  const name = layer.dataset.of ?? ''
  melting.get(name)?.remove()
  melting.set(name, last)
  void last.animate({ opacity: 0 }, { duration: MELT_MS, easing: 'ease-out', fill: 'forwards' }).finished.finally(() => {
    last.remove()
  })
}

/** The styles that are still on their way: without them a shape would be a wrong one. */
const stylesToCome = () =>
  Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'))
    .filter(link => !link.sheet)
    .map(
      link =>
        new Promise(done => {
          link.addEventListener('load', done, { once: true })
          link.addEventListener('error', done, { once: true })
        }),
    )

/** For the layer itself: it paints the shapes in the element it stands in, which is seen once they are there. */
export function ink(layer: HTMLElement | null): (() => void) | undefined {
  const host = layer?.parentElement
  if (!layer || !host) return undefined
  /* the same shapes again, from a later step: these take the place of the last ones, nothing melts */
  melting.get(layer.dataset.of ?? '')?.remove()
  const draw = () => {
    const from = layer.getBoundingClientRect()
    layer.style.setProperty('--x', `${px(from.left)}px`)
    layer.style.clipPath = `path("${shapeOf(host, from)}")`
    host.dataset.drawn = ''
  }
  follow(layer)
  const size = new ResizeObserver(draw)
  const start = () => {
    draw()
    size.observe(host)
  }
  const styles = stylesToCome()
  if (styles.length) void Promise.all(styles).then(start)
  else start()
  document.fonts.addEventListener('loadingdone', draw)
  return () => {
    document.fonts.removeEventListener('loadingdone', draw)
    size.disconnect()
    melt(layer)
  }
}
