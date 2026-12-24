// The grey shapes of something still on its way, painted by one layer that lies over the page's own cards: every box
// marked data-bone and every line of a text marked data-lines is a hole in it, so one band of light, skullet's, crosses
// them all. It runs on the document's clock: however late a layer starts, it joins the light already under way.
import { shimmer } from 'skullet/internal'
import { calm } from '@/lib/dom'

/** how thick the bar of a line is, as a part of the size of its letters */
const THICK = 0.68
const LINE_ROUND_PX = 7
const MELT_MS = 120
/** longer than anything on a page takes to come in */
const STANDING_MS = 900

/** What is melting away, by the name of its layer. */
const melting = new Map<string, HTMLElement>()

const rounded = (value: number) => Math.round(value * 10) / 10

function box(x: number, y: number, width: number, height: number, round: number): string {
  const radius = rounded(Math.min(round, width / 2, height / 2))
  const [across, down] = [rounded(width - 2 * radius), rounded(height - 2 * radius)]
  const corner = (toX: number, toY: number) => `a${radius} ${radius} 0 0 1 ${toX} ${toY}`
  return `M${rounded(x + radius)} ${rounded(y)}h${across}${corner(radius, radius)}v${down}${corner(-radius, radius)}h${-across}${corner(-radius, -radius)}v${-down}${corner(radius, -radius)}z`
}
/* The way round decides: a shape inside another that runs against it is a hole. */
function oval(x: number, y: number, wide: number, tall: number, way: 0 | 1): string {
  const half = (toX: number) => `a${rounded(wide)} ${rounded(tall)} 0 1 ${way} ${rounded(toX)} 0`
  return `M${rounded(x - wide)} ${rounded(y)}${half(2 * wide)}${half(-2 * wide)}z`
}

/** A list that scrolls (data-cut) cuts off what stands outside it. */
function seen(node: Element, frame: DOMRect): DOMRect {
  const list = node.closest('[data-cut]')?.getBoundingClientRect()
  if (!list) return frame
  const [left, top] = [Math.max(frame.left, list.left), Math.max(frame.top, list.top)]
  return new DOMRect(
    left,
    top,
    Math.max(0, Math.min(frame.right, list.right) - left),
    Math.max(0, Math.min(frame.bottom, list.bottom) - top),
  )
}

/** A bone as wide as its own box, with that box's corners; data-hole makes a ring of it, the number is the hole's share. */
function boneOf(node: HTMLElement, from: DOMRect): string {
  const frame = seen(node, node.getBoundingClientRect())
  if (frame.width < 1 || frame.height < 1) return ''
  const [x, y] = [frame.left - from.left, frame.top - from.top]
  const hole = Number(node.dataset.hole)
  if (hole) {
    const [wide, tall] = [frame.width / 2, frame.height / 2]
    return oval(x + wide, y + tall, wide, tall, 1) + oval(x + wide, y + tall, wide * hole, tall * hole, 0)
  }
  const corner = getComputedStyle(node).borderTopLeftRadius
  const round = corner.includes('%') ? (parseFloat(corner) / 100) * frame.width : parseFloat(corner)
  return box(x, y, frame.width, frame.height, round)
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

/** For a bone that stands alone. */
export function inStep(bone: HTMLElement | null): void {
  if (bone) shimmer(bone)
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
  document.body.append(last)
  shimmer(last)
  const name = layer.dataset.of ?? ''
  melting.get(name)?.remove()
  melting.set(name, last)
  void last.animate({ opacity: 0 }, { duration: MELT_MS, easing: 'ease-out', fill: 'forwards' }).finished.finally(() => {
    last.remove()
    if (melting.get(name) === last) melting.delete(name)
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
    layer.style.clipPath = `path("${shapeOf(host, from)}")`
    shimmer(layer)
    host.dataset.drawn = ''
  }
  const size = new ResizeObserver(draw)
  let isHere = true
  const start = () => {
    if (!isHere) return
    draw()
    size.observe(host)
  }
  const styles = stylesToCome()
  if (styles.length) void Promise.all(styles).then(start)
  else start()
  document.fonts.addEventListener('loadingdone', draw)
  return () => {
    isHere = false
    document.fonts.removeEventListener('loadingdone', draw)
    size.disconnect()
    melt(layer)
  }
}
