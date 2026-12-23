// A page of the menu opens from the top: its blocks settle up one after another. Each block is told by itself, and nothing on
// the page's root changes, so the browser has no reason to work the whole page out again.
import { calm } from '@/lib/dom'

const [RISE, LASTS_MS, BEAT_MS, BEATS] = ['0 10px', 380, 30, 5]
const SETTLE = 'cubic-bezier(0.22, 1, 0.36, 1)'

export function unfold(): void {
  if (calm()) return
  const blocks = [...document.querySelectorAll('.page-css > main > *')]
  /* what is under the window's edge is simply there */
  const seen = blocks.filter(block => block.getBoundingClientRect().top < window.innerHeight)
  seen.forEach((block, index) => {
    block.animate([{ opacity: 0, translate: RISE }, {}], {
      duration: LASTS_MS,
      delay: Math.min(index, BEATS) * BEAT_MS,
      easing: SETTLE,
      fill: 'backwards',
    })
  })
}
