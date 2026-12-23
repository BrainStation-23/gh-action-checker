// What the parts of the stops say about the marks: how many one decides, and where each scored item stands.
import type { How, StopPart } from '@/lib/dto'

export const marksIn = (part: StopPart) => Object.values(part.items).reduce((sum, marks) => sum + marks, 0)

/** The numbers its words may hold. */
export const valuesOf = (part: StopPart) => ({ ...part.limits, points: part.points.length })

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

/** The marks that are decided at each stop. */
export function marksAt(how: How, order: readonly string[]): Record<string, number> {
  const marks = Object.fromEntries(order.map(key => [key, 0]))
  for (const item of how.scoring.items) {
    const key = order[placeOf(how, order, item.key)?.stop ?? -1]
    if (key !== undefined) marks[key] = (marks[key] ?? 0) + item.marks
  }
  return marks
}
