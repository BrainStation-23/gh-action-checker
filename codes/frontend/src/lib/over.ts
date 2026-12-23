// Where a list or a pane stands that opens from a button: in the browser's top layer, over every bar and note of the page,
// where no card cuts it and no page grows by it. The stylesheet says how it likes to stand (.menu-box in styles/base.css);
// this keeps it in the window and with its button, frame by frame, for as long as it is open.

type Side = 'up' | 'down'
interface Span {
  top: number
  bottom: number
}
interface Pane {
  node: HTMLElement
  /** what it opens from */
  from: HTMLElement
  side: Side
  /** its end stands in line with the end of its button */
  isEnd: boolean
  /** a calendar is shown whole and may cover its button for that; a list gives way and scrolls */
  isWhole: boolean
  /** how far it keeps from its button and from the edges of the window, in px */
  gap: number
  edge: number
}

/** A list with less room than this, in px, changes to the other side of its button, or covers it where no side has more. */
const LEAST = 180
/** pinched larger than this, what is seen of a page is no measure for what fits into its window */
const PINCHED = 1.01

function paneOf(node: HTMLElement, from: HTMLElement): Pane {
  const look = getComputedStyle(node)
  const read = (name: string) => look.getPropertyValue(name).trim()
  return {
    node,
    from,
    side: read('--opens') === 'up' ? 'up' : 'down',
    isEnd: read('--align') === 'end',
    isWhole: read('--whole') === '1',
    gap: parseFloat(read('--gap')),
    edge: parseFloat(read('--edge')),
  }
}

/** What it may take of the window: what is under the bar at its top and over a phone's keyboard. */
function viewOf(edge: number): Span {
  const bar = document.querySelector('.top')?.getBoundingClientRect().bottom ?? 0
  const seen = window.visualViewport
  if (!seen || seen.scale > PINCHED) return { top: Math.max(bar, 0) + edge, bottom: document.documentElement.clientHeight - edge }
  return { top: Math.max(bar, seen.offsetTop) + edge, bottom: seen.offsetTop + seen.height - edge }
}

/** It keeps its place in the window while the page scrolls: a bar around it is fixed, or sticks just now. */
function standsStill(from: Element): boolean {
  for (let node: Element | null = from; node; node = node.parentElement) {
    const { position, top } = getComputedStyle(node)
    if (position === 'fixed') return true
    if (position === 'sticky' && Math.abs(node.getBoundingClientRect().top - parseFloat(top)) < 1) return true
  }
  return false
}

/** Less than a pixel is no change: rounded anew at every step of a scroll, it would tremble. */
function write(node: HTMLElement, name: 'left' | 'top' | 'max-height' | '--wide', to: number): void {
  if (Math.abs(parseFloat(node.style.getPropertyValue(name)) - to) < 1) return
  node.style.setProperty(name, `${Math.round(to)}px`)
}

/** To the side that has room for it. A calendar that is open changes only to a side that takes the whole of it. */
function turn(pane: Pane, room: Readonly<Record<Side, number>>, needs: number, isNew: boolean): void {
  const other = pane.side === 'up' ? 'down' : 'up'
  if (room[pane.side] >= needs || room[other] <= room[pane.side]) return
  if (isNew || !pane.isWhole || room[other] >= needs) pane.side = other
}

/** Over or under its button, no higher than the room there; over the button itself where neither side has enough. */
function fit(pane: Pane, box: DOMRect, view: Span, isNew: boolean): { top: number; covers: boolean } {
  const { node, gap, isWhole } = pane
  const room = { up: box.top - gap - view.top, down: view.bottom - box.bottom - gap }
  const tall = node.offsetHeight
  const least = isWhole ? tall : Math.min(tall, LEAST)
  turn(pane, room, isNew ? tall : least, isNew)
  const covers = room[pane.side] < least
  const whole = view.bottom - view.top
  const most = isWhole ? whole : Math.min(whole, LEAST)
  write(node, 'max-height', covers ? most : room[pane.side])
  const height = node.offsetHeight
  const near = pane.side === 'up' ? box.top - gap - height : box.bottom + gap
  return { covers, top: covers ? Math.max(view.top, Math.min(near, view.bottom - height)) : near }
}

/** In line with the start or the end of its button, whichever it likes and has room for; else as near as the window lets it. */
function leftOf({ isEnd, edge }: Pane, box: DOMRect, width: number): number {
  const last = document.documentElement.clientWidth - edge - width
  const [start, end] = [box.left, box.right - width]
  const fitting = (isEnd ? [end, start] : [start, end]).find(left => left >= edge && left <= last)
  return fitting ?? Math.max(edge, Math.min(start, last))
}

/** `isNew`: it has just opened. */
function place(pane: Pane, isNew = false): void {
  const { node, from, edge } = pane
  const box = from.getBoundingClientRect()
  if (!box.width) return
  write(node, '--wide', box.width)
  const view = viewOf(edge)
  const { top, covers } = fit(pane, box, view, isNew)
  const left = leftOf(pane, box, node.offsetWidth)
  /* laid on the page itself while its button goes with the page: the browser scrolls both in one, and no script runs after it */
  const isStill = covers || standsStill(from)
  node.style.position = isStill ? 'fixed' : 'absolute'
  write(node, 'left', left + (isStill ? 0 : window.scrollX))
  write(node, 'top', top + (isStill ? 0 : window.scrollY))
  /* its button is under the bar or out of the window: alone it would slide over the bar */
  node.toggleAttribute('data-gone', !isStill && (box.bottom < view.top || box.top > view.bottom))
  if (isNew) node.style.transformOrigin = `${Math.round(box.left + box.width / 2 - left)}px ${pane.side === 'up' ? '100%' : '0'}`
}

/** Into the browser's top layer, over what stands there already; false where the browser has none. */
export function raise(node: HTMLElement): boolean {
  if (!('showPopover' in node)) return false
  node.popover = 'manual'
  if (node.matches(':popover-open')) node.hidePopover()
  node.showPopover()
  return true
}

/** Over the page of a browser without a top layer: on the side it likes, held by the element it opens from. */
const ABOVE = '40'
function layBeside(node: HTMLElement, from: HTMLElement): () => void {
  const pane = paneOf(node, from)
  const isLoose = getComputedStyle(from).position === 'static'
  if (isLoose) from.style.position = 'relative'
  const box = from.getBoundingClientRect()
  write(node, '--wide', box.width)
  node.style.position = 'absolute'
  node.style.zIndex = ABOVE
  node.style.setProperty(pane.side === 'up' ? 'bottom' : 'top', `calc(100% + ${pane.gap}px)`)
  write(node, 'left', leftOf(pane, box, node.offsetWidth) - box.left - from.clientLeft)
  return () => {
    if (isLoose) from.style.removeProperty('position')
  }
}

/** A ref for what opens from the element around it, with the class menu-box. */
export function standOver(node: HTMLElement | null): (() => void) | undefined {
  const from = node?.parentElement
  if (!node || !from) return undefined
  if (!raise(node)) return layBeside(node, from)
  const pane = paneOf(node, from)
  place(pane, true)
  let [frame, tall] = [0, document.body.offsetHeight]
  const follow = () => {
    frame = requestAnimationFrame(follow)
    const now = document.body.offsetHeight
    /* a page that got shorter is not held at its old length by a list that still lies on it */
    if (now !== tall) pane.node.style.position = 'fixed'
    tall = now
    place(pane)
  }
  frame = requestAnimationFrame(follow)
  return () => {
    cancelAnimationFrame(frame)
  }
}

/** Scrolls a list until a row of it is seen. The page stays where it is: scrollIntoView would move that as well. */
export function showRow(row: HTMLElement | null): void {
  const list = row?.offsetParent
  if (!row || !list) return
  const last = row.offsetTop
  const first = last + row.offsetHeight - list.clientHeight
  list.scrollTop = Math.max(first, Math.min(list.scrollTop, last))
}
