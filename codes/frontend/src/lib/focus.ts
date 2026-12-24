// How people come into focus and go out of it: a wave that runs from the control that was pressed over what is on screen.
// A name goes soft by a filter and a face gives way to its soft picture (styles/veil.css), and works the styles out once for
// all of them. What is out of sight changes at once.
import { calm } from '@/lib/dom'

const PEOPLE = '[data-tells], [data-veiled], .ava[data-short]'
/** wears its place in the wave while the wave runs */
const PULLED = 'data-pulled'
/** how far the wave gets in a millisecond, in px, and how long it may keep anybody waiting */
const PACE = 4
const LATEST_MS = 110
/** the wait of the last one and its own way, as long as in styles/veil.css */
const WHOLE_MS = LATEST_MS + 220
/** With more on screen than this, the ones farthest away change at once. */
const MOST = 90

export interface Point {
  left: number
  top: number
}
let pulled: HTMLElement[] = []
let ending = 0

export const middleOf = (box: DOMRect): Point => ({ left: box.left + box.width / 2, top: box.top + box.height / 2 })
const isSeen = (box: DOMRect) => box.width > 0 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth

function letGo(): void {
  for (const node of pulled) {
    node.removeAttribute(PULLED)
    node.style.removeProperty('--wait')
  }
  pulled = []
}

/** Changes the page by `change`, and has what is on screen go there from how it looks now. */
export function pullFocus(from: Point, change: () => void): void {
  window.clearTimeout(ending)
  letGo()
  if (calm()) {
    change()
    return
  }
  const near: { node: HTMLElement; wait: number }[] = []
  for (const node of document.querySelectorAll<HTMLElement>(PEOPLE)) {
    const box = node.getBoundingClientRect()
    if (!isSeen(box)) continue
    const middle = middleOf(box)
    near.push({ node, wait: Math.min(LATEST_MS, Math.hypot(middle.left - from.left, middle.top - from.top) / PACE) })
  }
  near.sort((one, other) => one.wait - other.wait)
  pulled = near.slice(0, MOST).map(({ node, wait }) => {
    node.style.setProperty('--wait', `${Math.round(wait)}ms`)
    node.setAttribute(PULLED, '')
    return node
  })
  change()
  ending = window.setTimeout(letGo, WHOLE_MS)
}
