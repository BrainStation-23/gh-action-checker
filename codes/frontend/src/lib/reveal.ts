// Brings a text of the page that was just opened into view and lights it up for a moment.
import { calm } from '@/lib/dom'
import { isTravelling } from '@/lib/router'

const PLACES = 'main :is(h1, h2, h3, h4, li, p, dt, dd, td, b)'
const TRIES = 60
const LIT_MS = 2600

const plain = (text: string) => text.replace(/\s+/g, ' ').trim()

/* The smallest element that holds the text comes last in its own branch. */
function placeOf(text: string): HTMLElement | undefined {
  const wanted = plain(text)
  return [...document.querySelectorAll<HTMLElement>(PLACES)].findLast(node => plain(node.textContent).includes(wanted))
}

/** Waits for the page to be drawn; gives up quietly when the text is not on it. */
export function reveal(text: string, tries = TRIES): void {
  requestAnimationFrame(() => {
    const place = isTravelling() ? undefined : placeOf(text)
    if (!place) {
      if (tries > 0) reveal(text, tries - 1)
      return
    }
    place.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' })
    place.dataset.sought = ''
    window.setTimeout(() => {
      delete place.dataset.sought
    }, LIT_MS)
  })
}
