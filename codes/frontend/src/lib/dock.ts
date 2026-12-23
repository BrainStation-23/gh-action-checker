// What the bar at the foot of the window shows: the parts the page has told it, the facts the reader picked, and whether it
// is folded away. The page's parts last as long as the page, the rest is kept for the next visit.
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { recall, remember } from '@/lib/dom'
import { closed } from '@/lib/enums'
import { DOCK_FIGURE, type DockFigure } from '@/lib/enums.generated'
import { storeOf } from '@/lib/store'

/** A part of a page: the id it has there, its icon, and its name where that comes from the data. Without one the id is the
    key of its name (jump.<id>). */
export type PagePart = readonly [id: string, icon: string, name?: string]
/** A page with nothing to jump to: no floating bar. */
export const NO_PARTS: readonly PagePart[] = []
export interface PageParts {
  page: string
  list: readonly PagePart[]
}

const [FIGURES, FOLDED] = ['gac-dock-figures', 'gac-dock-folded']
const NONE: PageParts = { page: '', list: [] }
const root = document.documentElement

const parts = storeOf(NONE)
export const usePartsOfPage = parts.useValue

/** A page tells its parts. `list` is the same on every render: the page keeps it outside its component. */
export function usePageParts(page: string, list: readonly PagePart[]): void {
  /* before the page is drawn: the room it keeps for the bar would lengthen it later */
  useLayoutEffect(() => {
    if (!list.length) return undefined
    parts.write({ page, list })
    root.dataset.parts = ''
    return () => {
      parts.write(NONE)
      delete root.dataset.parts
    }
  }, [page, list])
}

/** What stands over the results and comes before the bar: the bar makes room for it. The page's root says so, because a
    stylesheet that looks for it by itself has the whole page worked out again at every change. */
export function useBeside(what: 'picks' | 'report', isThere: boolean): void {
  useLayoutEffect(() => {
    if (!isThere) return undefined
    root.setAttribute(`data-${what}`, '')
    return () => {
      root.removeAttribute(`data-${what}`)
    }
  }, [what, isThere])
}

/** What is worked with at the foot of the window, such as a player: the bar steps aside while it stands there. */
export function useAtFoot<Element extends HTMLElement>(): RefObject<Element | null> {
  const ref = useRef<Element>(null)
  useEffect(() => {
    if (!ref.current) return undefined
    const watch = new IntersectionObserver(([seen]) => root.toggleAttribute('data-aside', !!seen?.isIntersecting), {
      rootMargin: '-86% 0px 0px 0px',
    })
    watch.observe(ref.current)
    return () => {
      watch.disconnect()
      root.removeAttribute('data-aside')
    }
  }, [])
  return ref
}

const inOrder = (wanted: readonly string[]) => DOCK_FIGURE.filter(figure => wanted.includes(figure))
const kept = inOrder(recall(FIGURES).split(',').filter(closed(DOCK_FIGURE).isValue))
const figures = storeOf<readonly DockFigure[]>(kept.length ? kept : DOCK_FIGURE)
export const useFigures = figures.useValue

/** Shows a fact or takes it away; the last one stays. */
export function flipFigure(figure: DockFigure): void {
  const now = figures.read()
  const next = now.includes(figure) ? now.filter(one => one !== figure) : inOrder([...now, figure])
  if (!next.length) return
  figures.write(next)
  remember(FIGURES, next.join(','))
}

const folded = storeOf(recall(FOLDED) === '1')
root.toggleAttribute('data-folded', folded.read())
export const useFolded = folded.useValue

export function fold(away: boolean): void {
  folded.write(away)
  root.toggleAttribute('data-folded', away)
  remember(FOLDED, away ? '1' : '')
}
