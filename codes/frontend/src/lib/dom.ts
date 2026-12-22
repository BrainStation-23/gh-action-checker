// Small things asked of the page itself.
import { useEffect, useRef } from 'react'

/** Closes something open on Escape or a press outside it. */
export function useDismiss<Box extends HTMLElement>(open: boolean, close: () => void) {
  const box = useRef<Box>(null)
  useEffect(() => {
    if (!open) return
    const press = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) close()
    }
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      close()
      box.current?.querySelector('button')?.focus()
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

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export const scrollTo = (id: string) => {
  document.getElementById(id)?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' })
}

export function useTitle(title: string): void {
  useEffect(() => {
    document.title = title
  }, [title])
}
