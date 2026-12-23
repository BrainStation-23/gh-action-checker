// Another learner chosen from the bar over the page opens where the reader was: the same tab, as far down, the same
// button in focus.
import { useLayoutEffect, type RefObject } from 'react'

let kept: { down: number; focus: string } | undefined

const startOf = (bar: HTMLElement) => (bar.previousElementSibling?.getBoundingClientRect().bottom ?? 0) + window.scrollY

/** The button in focus, or the one whose open menu is. */
function inFocus(): string {
  const near = document.activeElement?.closest('[data-testid], .select')
  const button = near?.matches('.select') ? near.querySelector('[data-testid]') : near
  return button?.getAttribute('data-testid') ?? ''
}

export function keepPlace(bar: HTMLElement | null): void {
  if (bar) kept = { down: window.scrollY - startOf(bar), focus: inFocus() }
}

export function useKeptPlace(bar: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const node = bar.current
    if (!node || !kept) return
    const { down, focus } = kept
    kept = undefined
    node.toggleAttribute('data-stuck', true)
    window.scrollTo(0, startOf(node) + down)
    if (focus) node.querySelector<HTMLElement>(`[data-testid="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true })
  }, [bar])
}
