// While the page rushes past a mouse that rests, the browser would light up, ask and redraw everything that slides under it.
// A clear sheet (styles/base.css) keeps the pointer off the page for that long. It is gone as soon as the page is slow enough
// to be aimed at, a click it takes is handed on, and it lies under the bars, which stand still.

/** faster than this nobody presses a thing that moves, in px per ms */
const RUSH = 0.4
/** the page has stopped when no step came for this long, and a step after a rest is counted as if it took so long, in ms */
const STILL_MS = 70

const TAKES_FOCUS = 'a[href], button, input, select, textarea, summary, [tabindex]'

/** the same click once more: where it was, and with which keys */
const againOf = ({ clientX, clientY, ctrlKey, metaKey, shiftKey, altKey, detail }: MouseEvent): MouseEventInit => ({
  bubbles: true,
  cancelable: true,
  composed: true,
  view: window,
  ...{ clientX, clientY, ctrlKey, metaKey, shiftKey, altKey, detail },
})

export function shieldRush(): () => void {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return () => undefined
  let [last, top, timer, isPressed] = [0, window.scrollY, 0, false]
  let meant: Element | null = null
  const lay = (isLaid: boolean) => {
    document.body.toggleAttribute('data-rushes', isLaid)
  }
  const step = () => {
    const [now, next] = [performance.now(), window.scrollY]
    const speed = Math.abs(next - top) / Math.min(STILL_MS, Math.max(1, now - last))
    last = now
    top = next
    window.clearTimeout(timer)
    /* a text that is being marked, or a thing that is dragged, keeps its pointer */
    if (isPressed || speed < RUSH) {
      lay(false)
      return
    }
    lay(true)
    timer = window.setTimeout(lay, STILL_MS, false)
  }
  const press = (event: PointerEvent) => {
    isPressed = true
    const isLaid = document.body.hasAttribute('data-rushes')
    lay(false)
    meant = isLaid && event.button === 0 ? document.elementFromPoint(event.clientX, event.clientY) : null
  }
  /* the sheet took the press: its click goes to what was under it, if that is still there */
  const pass = (event: MouseEvent) => {
    const to = meant
    meant = null
    if (!to || event.target !== document.body || document.elementFromPoint(event.clientX, event.clientY) !== to) return
    event.stopImmediatePropagation()
    to.closest<HTMLElement>(TAKES_FOCUS)?.focus({ preventScroll: true })
    to.dispatchEvent(new MouseEvent('click', againOf(event)))
  }
  const letGo = () => {
    isPressed = false
  }
  const stop = new AbortController()
  const options = { passive: true, signal: stop.signal }
  window.addEventListener('scroll', step, options)
  window.addEventListener('pointerdown', press, options)
  window.addEventListener('click', pass, { capture: true, signal: stop.signal })
  for (const name of ['pointerup', 'pointercancel', 'dragend', 'blur']) window.addEventListener(name, letGo, options)
  return () => {
    stop.abort()
    window.clearTimeout(timer)
    lay(false)
  }
}
