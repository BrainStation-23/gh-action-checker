import { useCallback, useEffect, useState } from 'react'
/** The width of an element, kept current. */
export function useWidth<Box extends HTMLElement>(): [(node: Box | null) => (() => void) | undefined, number] {
  const [width, setWidth] = useState(0)
  const watch = useCallback((node: Box | null) => {
    if (!node) return undefined
    setWidth(Math.round(node.clientWidth))
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width))
    })
    observer.observe(node)
    return () => {
      observer.disconnect()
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
