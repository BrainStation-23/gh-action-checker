// Small sums that many pages need.
export const sumOf = <Item>(list: readonly Item[], pick: (item: Item) => number): number =>
  list.reduce((total, item) => total + pick(item), 0)
export const sum = (values: readonly number[]): number => sumOf(values, value => value)

export const within = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value))

/** The number a text holds, null when it holds none. */
export const numberIn = (text?: string | null): number | null => (text && Number.isFinite(Number(text)) ? Number(text) : null)

/** The same choices with this one put in, or taken out when it was there. */
export function flipped<Choice>(chosen: ReadonlySet<Choice>, choice: Choice): Set<Choice> {
  const next = new Set(chosen)
  if (!next.delete(choice)) next.add(choice)
  return next
}
