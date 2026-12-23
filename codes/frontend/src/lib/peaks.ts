// Which bars of a row can carry their number: the ones no higher bar stands near, so that no two numbers touch.
import { textWidth } from '@/lib/measure'

/** How many bars on each side a number of this width covers. */
const coverOf = (texts: readonly string[], slot: number, size: number) =>
  slot > 0 ? Math.max(0, Math.ceil((Math.max(0, ...texts.map(text => textWidth(text, size, 550))) + 4) / slot) - 1) : texts.length

/** The places whose number is written, in a row where each bar has `slot` px and the numbers are `size` rem. */
export function peaksOf(values: readonly number[], texts: readonly string[], slot: number, size: number): ReadonlySet<number> {
  const shown = values.flatMap((value, index) => (value > 0 ? [index] : [])).toSorted((one, two) => (values[two] ?? 0) - (values[one] ?? 0))
  const cover = coverOf(
    shown.map(index => texts[index] ?? ''),
    slot,
    size,
  )
  const taken = new Set<number>()
  for (const index of shown) if (![...taken].some(other => Math.abs(other - index) <= cover)) taken.add(index)
  return taken
}
