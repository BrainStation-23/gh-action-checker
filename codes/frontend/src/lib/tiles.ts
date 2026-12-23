// Which way each tile of a treemap can hold its words. Tiles that cannot hold them in any way are gathered into one last tile.
import { textWidth } from '@/lib/measure'
import { squarify, type Rect } from '@/lib/squarify'

/** Beside its sign, under it, under it in small type, in one line, or without a sign. */
export type Look = 'wide' | 'tall' | 'slim' | 'flat' | 'bare'
export interface TileText {
  label: string
  /** the amount with its unit, and the amount alone where that is too long */
  note: string
  brief: string
  signed: boolean
}
export interface Tile {
  rect: Rect
  look: Look | null
}
/** The type of each look in rem, as `.treemap [data-look]` in styles/activity.css sets it. */
const TYPE: Readonly<Record<Look, { name: number; amount: number }>> = {
  wide: { name: 0.94, amount: 0.86 },
  tall: { name: 0.78, amount: 0.78 },
  slim: { name: 0.78, amount: 0.78 },
  flat: { name: 0.78, amount: 0.78 },
  bare: { name: 0.78, amount: 0.78 },
}
const BOLD = 700
const LOOKS: readonly Look[] = ['wide', 'tall', 'slim', 'flat', 'bare']
/** The share of the map the last tile gets at least, tried in turn: its words need room even when its amount is tiny. */
const FLOORS = [0, 0.03, 0.05, 0.08]

/** The room a look needs: its sides, its sign, its words. */
function needs(look: Look, { label, note, brief, signed }: TileText): readonly [width: number, height: number] {
  const { name, amount } = TYPE[look]
  const wide = textWidth(label, name, BOLD)
  const number = textWidth(look === 'wide' ? note : brief, amount, 400)
  if (look === 'wide') return [30 + Math.max(wide + (signed ? 26 : 0), number), 60]
  if (look === 'tall') return [22 + Math.max(wide, number), signed ? 74 : 52]
  if (look === 'slim') return [16 + Math.max(wide, number), signed ? 66 : 42]
  if (look === 'flat') return [28 + (signed ? 21 : 0) + wide + number, 28]
  return [16 + Math.max(wide, number), 42]
}
const lookOf = (rect: Rect, text: TileText): Look | null =>
  LOOKS.find(look => {
    const [width, height] = needs(look, text)
    return rect.width >= width && rect.height >= height
  }) ?? null

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)

/**
 * The tiles of `values` (from large to small) in `box`: the first ones each with its words, then one for all the others.
 * `rest` writes the words of that last tile.
 */
export function tilesOf(values: readonly number[], texts: readonly TileText[], box: Rect, rest: (from: number) => TileText): Tile[] {
  const total = sum(values)
  const cut = (own: number, floor = 0): Tile[] => {
    const some = own < values.length ? [...values.slice(0, own), Math.max(total * floor, sum(values.slice(own)))] : values
    return squarify(some, box).map((rect, at) => {
      const text = at < own ? texts[at] : rest(own)
      return { rect, look: text ? lookOf(rect, text) : null }
    })
  }
  const all = cut(values.length)
  if (all.every(tile => tile.look)) return all
  for (let own = values.length - 2; own > 0; own--) {
    const tiles = FLOORS.map(floor => cut(own, floor)).find(some => some.every(tile => tile.look))
    if (tiles) return tiles
  }
  return all
}
