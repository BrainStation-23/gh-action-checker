// Rows, columns or cells that find their new place: after a filter, a sort or fresh data each one slides there from where it
// stood, and a new one fades in. Each says who it is by `data-row`. A list is measured when the browser has laid it out,
// so one far below the window costs nothing until it comes near.
import { useCallback, useLayoutEffect, useRef, type RefCallback } from 'react'
import { calm } from '@/lib/dom'

type Place = readonly [middle: number, top: number]
type Places = ReadonlyMap<string, Place>
interface List {
  box: HTMLElement
  stood: Places
}
/** a move adds itself to one that is still on its way, so a second change never makes a row jump */
const MOVE: KeyframeAnimationOptions = { duration: 380, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', composite: 'add' }
const COME: KeyframeAnimationOptions = { duration: 260, easing: 'ease-out' }

/** Where a row stands in its box, whatever became of the box. */
const placeOf = (row: HTMLElement, box: HTMLElement): Place => {
  const [left, top] = row.offsetParent === box ? [0, 0] : [box.offsetLeft, box.offsetTop]
  return [row.offsetLeft + row.offsetWidth / 2 - left, row.offsetTop - top]
}
const rowsOf = (box: HTMLElement) => [...box.children].filter((row): row is HTMLElement => row instanceof HTMLElement && !!row.dataset.row)
const nameOf = (row: HTMLElement) => row.dataset.row ?? ''
const placesOf = (box: HTMLElement): Places => new Map(rowsOf(box).map(row => [nameOf(row), placeOf(row, box)]))

/** `order` is the rows' names joined: the rows are looked at when it changes, and only those in the window move. What
    does not move still has its places kept, for when it does again. */
export function useShuffle<Box extends HTMLElement>(order: string, moves = true): RefCallback<Box> {
  const list = useRef<List>(undefined)
  useLayoutEffect(() => {
    const shown = list.current
    if (!shown?.stood.size) return
    const [before, now] = [shown.stood, placesOf(shown.box)]
    shown.stood = now
    if (!moves || calm()) return
    const shift = shown.box.getBoundingClientRect().top
    const isSeen = (top: number) => top + shift > -200 && top + shift < window.innerHeight + 200
    for (const row of rowsOf(shown.box)) {
      const was = before.get(nameOf(row))
      const [middle, top] = now.get(nameOf(row)) ?? [0, 0]
      if (!isSeen(top) && !(was && isSeen(was[1]))) continue
      if (!was) row.animate([{ opacity: 0 }, { opacity: 1 }], COME)
      else if (was[0] !== middle || was[1] !== top)
        row.animate([{ translate: `${was[0] - middle}px ${was[1] - top}px` }, { translate: '0px 0px' }], MOVE)
    }
  }, [order, moves])
  return useCallback((box: Box | null) => {
    if (!box) return undefined
    const shown: List = { box, stood: new Map() }
    list.current = shown
    const sizes = new ResizeObserver(() => {
      shown.stood = placesOf(box)
    })
    sizes.observe(box)
    return () => {
      sizes.disconnect()
      list.current = undefined
    }
  }, [])
}
