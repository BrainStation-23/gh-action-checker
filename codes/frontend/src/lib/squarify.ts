// Places values as tiles whose areas are their shares, as near to square as the box allows (Bruls, Huizing, van Wijk).
export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** How far from square the worst tile of a row is. */
function worst(row: readonly number[], side: number): number {
  const sum = row.reduce((total, area) => total + area, 0)
  return Math.max(...row.map(area => Math.max((side * side * area) / (sum * sum), (sum * sum) / (side * side * area))))
}

function lay(row: readonly number[], box: Rect): { placed: Rect[]; rest: Rect } {
  const sum = row.reduce((total, area) => total + area, 0)
  const across = box.width >= box.height
  const depth = sum / (across ? box.height : box.width)
  let at = 0
  const placed = row.map(area => {
    const length = area / depth
    const rect = across
      ? { x: box.x, y: box.y + at, width: depth, height: length }
      : { x: box.x + at, y: box.y, width: length, height: depth }
    at += length
    return rect
  })
  const rest = across ? { ...box, x: box.x + depth, width: box.width - depth } : { ...box, y: box.y + depth, height: box.height - depth }
  return { placed, rest }
}

/** The tiles of `values`, which come sorted from large to small and are all above zero. */
export function squarify(values: readonly number[], box: Rect): Rect[] {
  const total = values.reduce((sum, value) => sum + value, 0)
  if (!total || box.width <= 0 || box.height <= 0) return []
  const areas = values.map(value => (value / total) * box.width * box.height)
  const out: Rect[] = []
  let rest = box
  let row: number[] = []
  for (const area of areas) {
    const side = Math.min(rest.width, rest.height)
    if (!row.length || worst([...row, area], side) <= worst(row, side)) {
      row.push(area)
      continue
    }
    const done = lay(row, rest)
    out.push(...done.placed)
    rest = done.rest
    row = [area]
  }
  return [...out, ...lay(row, rest).placed]
}
