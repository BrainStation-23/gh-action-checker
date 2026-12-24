// What follows the scrolling at the foot of the window. The share that is read is written straight into the bar, so a page
// that moves never draws React again; only the bar's coming and going does.
import { useEffect, useRef, useState } from 'react'

/** The page has stopped when it did not move for this long, in ms. */
const STOPPED = 120
let moved = -STOPPED
window.addEventListener(
  'scroll',
  () => {
    moved = performance.now()
  },
  /* a table or a piece of code that scrolls in itself counts too */
  { passive: true, capture: true },
)
/** While something scrolls, water stands still and nothing answers what slides past under the pointer: the scroll has the
    frame for itself. */
export const isScrolling = (now: number): boolean => now - moved < STOPPED

/** the page has to move this far before the bar comes, in px */
const BEGUN = 320
/** The footer comes in when the end is nearer than the first and goes when it is farther than the second, in screens. Nothing
    changes between them, so whatever a hand does at the end of a page, the foot of the window stands still. */
const [NEAR_END, FAR_FROM_END] = [0.35, 0.7]
/** a page that is hardly taller than the window is read as soon as it is open, in px */
const HARDLY = 8

/** Whether the page has moved. `onRead` is told how far down it is, from 0 to 1. */
export function useScrolled(onRead: (share: number) => void): boolean {
  const [begun, setBegun] = useState(false)
  const tell = useRef(onRead)
  const share = useRef(0)
  useEffect(() => {
    tell.current = onRead
    onRead(share.current)
  }, [onRead])
  useEffect(() => {
    const root = document.documentElement
    let isAway = false
    let [frame, tall, room] = [0, 0, 0]
    /* the heights are measured when they change, not on every frame of a scroll */
    const measure = () => {
      tall = root.clientHeight
      room = document.body.offsetHeight - tall
    }
    const read = (changed: boolean) => {
      frame = 0
      if (changed) measure()
      const top = window.scrollY
      share.current = room > HARDLY ? Math.min(1, Math.max(0, top / room)) : 1
      tell.current(share.current)
      setBegun(top > BEGUN)
      const goes = room - top > tall * (isAway ? NEAR_END : FAR_FROM_END)
      if (goes === isAway) return
      isAway = goes
      root.toggleAttribute('data-foot-away', isAway)
    }
    const follow = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          read(false)
        })
    }
    const again = () => {
      read(true)
    }
    const grown = new ResizeObserver(again)
    grown.observe(document.body)
    window.addEventListener('resize', again)
    window.addEventListener('scroll', follow, { passive: true })
    return () => {
      grown.disconnect()
      window.removeEventListener('resize', again)
      window.removeEventListener('scroll', follow)
      cancelAnimationFrame(frame)
      root.removeAttribute('data-foot-away')
    }
  }, [])
  return begun
}
