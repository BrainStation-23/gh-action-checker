// A page of the menu opens from the top: its blocks settle up together, and can be read from the first frame. Nothing on the
// page's root changes, so the browser has no reason to work the whole page out again.
import { calm } from '@/lib/dom'

const FROM = { opacity: 0.4, translate: '0 6px' }
const SETTLE: KeyframeAnimationOptions = { duration: 160, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }

export function unfold(): void {
  if (calm()) return
  const blocks = [...document.querySelectorAll('.page-css > main > *')]
  /* what is under the window's edge is simply there */
  const seen = blocks.filter(block => block.getBoundingClientRect().top < window.innerHeight)
  for (const block of seen) block.animate([FROM, {}], SETTLE)
}
