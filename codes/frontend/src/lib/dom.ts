// Small things asked of the page itself.
import { useEffect, useRef, type KeyboardEvent as Press } from 'react'

/** What is open just now, the newest last: a list can be open inside a pane. */
const opened: object[] = []

/** Closes something open on Escape or a press outside it. Escape closes the newest only. */
export function useDismiss<Box extends HTMLElement>(open: boolean, close: () => void) {
  const box = useRef<Box>(null)
  useEffect(() => {
    if (!open) return
    opened.push(box)
    return () => {
      opened.splice(opened.indexOf(box), 1)
    }
  }, [open])
  useEffect(() => {
    if (!open) return
    const press = (event: PointerEvent) => {
      if (box.current?.contains(event.target as Node)) return
      const field = document.activeElement
      /* what is typed counts when its field is left, and a field that is taken away is never left */
      if (field instanceof HTMLInputElement && box.current?.contains(field)) field.blur()
      close()
    }
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || opened.at(-1) !== box) return
      event.stopImmediatePropagation()
      close()
      box.current?.querySelector('button')?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', press)
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('pointerdown', press)
      document.removeEventListener('keydown', key, true)
    }
  }, [open, close])
  return box
}

const FAR = 1e6
const GLIDE: KeyframeAnimationOptions = { duration: 180, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
/** What a change moves sideways glides to its new place from where it is now, also in the middle of another glide. */
function glide(node: HTMLElement | null, change: () => void) {
  const from = node?.getBoundingClientRect().left ?? 0
  change()
  const way = from - (node?.getBoundingClientRect().left ?? 0)
  if (node && !calm() && Math.abs(way) > 1) node.animate([{ translate: `${way}px 0` }, { translate: '0 0' }], GLIDE)
}

/** Marks a sticky bar with data-stuck while the page passes under it. The element before the bar is watched, not the bar:
    WebKit does not report a sticky element that stops moving. `moves`: what in the bar makes room when it is marked. */
export function useStuck<Bar extends HTMLElement>(moves = '') {
  const bar = useRef<Bar>(null)
  useEffect(() => {
    const one = bar.current
    const before = one?.previousElementSibling
    if (!one || !before) return
    let eye: IntersectionObserver | undefined
    const watch = () => {
      eye?.disconnect()
      const { top, marginTop } = getComputedStyle(one)
      /* "auto" while the bar does not stick, and nothing at all once it has left the page */
      const line = Math.max(0, Math.round((parseFloat(top) || 0) - (parseFloat(marginTop) || 0)))
      eye = new IntersectionObserver(
        entries => {
          const seen = entries.at(-1)
          const stuck = Boolean(seen && !seen.isIntersecting && seen.boundingClientRect.bottom <= line + 1)
          if (stuck === one.hasAttribute('data-stuck')) return
          glide(moves ? one.querySelector<HTMLElement>(moves) : null, () => one.toggleAttribute('data-stuck', stuck))
        },
        /* everything below the line counts as seen, so a jump over the whole screen is told too */
        { rootMargin: `${-line}px 0px ${FAR}px` },
      )
      eye.observe(before)
    }
    watch()
    window.addEventListener('resize', watch)
    return () => {
      eye?.disconnect()
      window.removeEventListener('resize', watch)
    }
  }, [moves])
  return bar
}

/** A track wider than its place is scrolled until what is open in it stands in the middle. */
export function useMiddle<Track extends HTMLElement>(open: string) {
  const track = useRef<Track>(null)
  const isSet = useRef(false)
  useEffect(() => {
    const here = track.current?.querySelector<HTMLElement>('[aria-current], [aria-pressed="true"], [aria-checked="true"]')
    if (!track.current || !here) return
    const left = here.offsetLeft - (track.current.clientWidth - here.offsetWidth) / 2
    track.current.scrollTo({ left, behavior: isSet.current && !calm() ? 'smooth' : 'auto' })
    isSet.current = true
  }, [open])
  return track
}

/** A press that is not for the page: a shortcut of the browser, or a keyboard still putting a Bangla letter together. */
export const isTheirs = (event: Press) => event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export const scrollTo = (id: string) => {
  document.getElementById(id)?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' })
}

export function useTitle(title: string): void {
  useEffect(() => {
    document.title = title
  }, [title])
}

/** Keeps a choice for the next visit; in private mode it lasts for this page only. */
export const remember = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* private mode */
  }
}
export const recall = (key: string): string => {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}
