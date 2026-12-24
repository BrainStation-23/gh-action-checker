// Rows that take the place of others all at once, as an answer from the server does: they come out of the bones softly.
// The first ones are simply there, so nothing waits for a page to open.
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { calm } from '@/lib/dom'

const ARRIVE: KeyframeAnimationOptions = { duration: 180, easing: 'ease-out' }

/** `answer` names what is shown now; `parts` are the lists inside the box that hold it. */
export function useArrival<Box extends HTMLElement>(answer: string, parts: string): RefObject<Box | null> {
  const box = useRef<Box>(null)
  const last = useRef(answer)
  useLayoutEffect(() => {
    if (last.current === answer) return
    last.current = answer
    if (calm()) return
    for (const part of box.current?.querySelectorAll(parts) ?? []) part.animate([{ opacity: 0.2 }, { opacity: 1 }], ARRIVE)
  }, [answer, parts])
  return box
}
