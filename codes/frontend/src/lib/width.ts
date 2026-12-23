import { useCallback, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

/* One observer for every chart. The browser says all widths at once, after it has laid the page out and before it draws it;
   a chart that asks for its own width has the page laid out once more. */
const told = new Map<Element, (width: number) => void>()
const isTurning = () => CSS.supports('selector(:active-view-transition)') && document.documentElement.matches(':active-view-transition')
const observer = new ResizeObserver(entries => {
  const tell = () => {
    for (const { target, contentRect } of entries) told.get(target)?.(Math.round(contentRect.width))
  }
  /* drawn in this very frame, but not while pages change places: that would end the change */
  if (isTurning()) tell()
  else flushSync(tell)
})
/* A chart that grows with its new width is looked at again in the next frame, which Safari writes down as an error. */
window.addEventListener('error', event => {
  if (event.message.startsWith('ResizeObserver loop')) event.preventDefault()
})

/** The width of an element, kept current; 0 until it is known. */
export function useWidth<Box extends HTMLElement>(): [(node: Box | null) => (() => void) | undefined, number] {
  const [width, setWidth] = useState(0)
  const watch = useCallback((node: Box | null) => {
    if (!node) return undefined
    told.set(node, setWidth)
    observer.observe(node)
    return () => {
      told.delete(node)
      observer.unobserve(node)
    }
  }, [])
  return [watch, width]
}

/** Which section the reader has reached: the last one whose top passed the middle of the screen. */
export function useReached(ids: readonly string[]): string | undefined {
  const [here, setHere] = useState(ids[0])
  useEffect(() => {
    const reached = new Set<string>()
    const middle = new IntersectionObserver(
      entries => {
        for (const { target, isIntersecting } of entries)
          if (isIntersecting) reached.add(target.id)
          else reached.delete(target.id)
        setHere(ids.findLast(id => reached.has(id)) ?? ids[0])
      },
      { rootMargin: '99999px 0px -50% 0px' },
    )
    for (const id of ids) {
      const node = document.getElementById(id)
      if (node) middle.observe(node)
    }
    return () => {
      middle.disconnect()
    }
  }, [ids])
  return here
}
