// The theme switch: the new theme opens as a circle from the control that asked for it.
import { calm, remember } from '@/lib/dom'
import { storeOf } from '@/lib/store'

const LATE_MS = 300
/* The last theme asked for: a browser still drawing an earlier switch must not bring that one back. */
let wanted: string | undefined
const dark = storeOf(document.documentElement.dataset.theme === 'dark')
export const useDark = dark.useValue

export function flipTheme(from?: Element | null): void {
  const root = document.documentElement
  const next = (wanted ?? root.dataset.theme) === 'dark' ? 'light' : 'dark'
  wanted = next
  dark.write(next === 'dark')
  const set = () => {
    root.dataset.theme = wanted ?? next
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).backgroundColor)
  }
  remember('gac-theme', next)
  if (calm() || !('startViewTransition' in document)) {
    set()
    wanted = undefined
    return
  }
  const box = from?.getBoundingClientRect()
  root.style.setProperty('--turn-at', box ? `${box.left + box.width / 2}px ${box.top + box.height / 2}px` : '50% 0')
  root.classList.add('turning')
  /* a slow browser takes its picture of the old page first: the theme does not wait for that */
  const late = window.setTimeout(set, LATE_MS)
  const turn = document.startViewTransition(set)
  /* a second click skips the first turn, which is no error */
  turn.ready.catch(() => undefined)
  void turn.finished.finally(() => {
    window.clearTimeout(late)
    if (wanted !== next) return
    set()
    wanted = undefined
    root.classList.remove('turning')
  })
}
