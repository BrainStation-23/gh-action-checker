// What the parts of the stops say about the marks: how many one decides, and where each scored item stands.
import type { How, Limit, StopPart } from '@/lib/dto'
import type { Words } from '@/lib/words'

export const marksIn = (part: StopPart) => Object.values(part.items).reduce((sum, marks) => sum + marks, 0)

/** The numbers its words may hold. */
export function valuesOf(part: StopPart, { num, list }: Pick<Words, 'num' | 'list'>): Record<string, string | number> {
  const said = (limits: readonly Limit[]) => {
    const [first, ...others] = limits
    if (first && !others.length) return first.value
    return limits.map(({ value, of }) => `${num(value)} (${list([...of])})`).join(', ')
  }
  return { ...Object.fromEntries(Object.entries(part.limits).map(([name, limits]) => [name, said(limits)])), points: part.points.length }
}

/** Whether other parts have a share in the same marks. */
export function isSharedIn(how: How) {
  const all = Object.values(how.stops).flatMap(stop => stop.parts)
  return ({ items }: StopPart) => Object.keys(items).some(key => all.filter(part => key in part.items).length > 1)
}

/** Where a scored item is decided; one that several stops decide stands at the last of them. */
export function placeOf(how: How, order: readonly string[], item: string) {
  const places = order.flatMap((key, stop) =>
    (how.stops[key]?.parts ?? []).flatMap((part, index) => (item in part.items ? [{ stop, part: index }] : [])),
  )
  return places.at(-1)
}

export function marksAt(how: How, order: readonly string[]): Record<string, number> {
  const marks = Object.fromEntries(order.map(key => [key, 0]))
  for (const item of how.scoring.items) {
    const key = order[placeOf(how, order, item.key)?.stop ?? -1]
    if (key !== undefined) marks[key] = (marks[key] ?? 0) + item.marks
  }
  return marks
}
