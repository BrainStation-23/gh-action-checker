// Paints the water of a repo: a layer for each kind of file, pale where the light comes in and deeper below, up to a front
// that runs ahead of the reader. The stylesheet owns the colours.
import { STACK } from '@/modules/growth/lib/scene'

export interface Paints {
  /** a colour for each layer, from the floor up */
  far: readonly string[]
  skin: readonly string[]
  body: readonly string[]
  deep: readonly string[]
}
export type Tone = keyof Paints
export const TONES: readonly Tone[] = ['far', 'skin', 'body', 'deep']

export interface Surface {
  width: number
  height: number
  /** px over the floor by layer, then by column */
  tops: readonly Float32Array[]
  /** how far the near and the far edge of the surface are from where they rest, up is more; null for still water */
  waves: { near: Float32Array; far: Float32Array } | null
  /** the water has come this far; past the right wall it is everywhere */
  front: number
}

/** The water falls to the floor within this many px after its front. */
const FALL = 46
/** Water less deep than this makes smaller waves. */
const DEEP = 16
/** How far under the surface each veil of the deeper colour begins, and how strong each is. */
const VEILS: readonly (readonly [down: number, strength: number])[] = [
  [3, 0.15],
  [7, 0.17],
  [12, 0.2],
  [18, 0.23],
  [25, 0.27],
  [33, 0.32],
  [42, 0.42],
]
/** The floor lies this far below the picture, so that a veil moved down still reaches it. */
const CELLAR = 48

/** How much of the water stands at a place after its front. */
const stands = (x: number, front: number) => {
  const left = Math.min(1, Math.max(0, (front + FALL - x) / FALL))
  return left * left * (3 - 2 * left)
}

/** How thick a layer is where it is thickest: a veil that begins deeper lies under the next layer anyway. */
const thickOf = (tops: readonly Float32Array[], layer: number) => {
  const [row, under] = [tops[layer], tops[layer - 1]]
  return row ? row.reduce((most, up, column) => Math.max(most, up - (under?.[column] ?? 0)), 0) : 0
}

/** The outline of one layer, down to the floor. A boundary moves less the deeper it lies, so none ever crosses another. */
function outline({ width, height, tops, waves, front }: Surface, layer: number, side: 'near' | 'far'): Path2D {
  const [row, surface, wave] = [tops[layer], tops.at(-1), waves?.[side]]
  const path = new Path2D()
  if (!row || !surface) return path
  const gap = width / (row.length - 1)
  const y = (column: number) => {
    const share = stands(column * gap, front)
    const [up, whole] = [(row[column] ?? 0) * share, (surface[column] ?? 0) * share]
    if (whole < 0.5) return height + 1
    const depth = up / whole
    return height - up - (wave?.[column] ?? 0) * Math.sqrt(depth) * depth * Math.min(1, whole / DEEP)
  }
  const last = row.length - 1
  path.moveTo(0, height + CELLAR)
  let from = y(0)
  path.lineTo(0, from)
  for (let column = 1; column < last; column++) {
    const [here, next] = [y(column), y(column + 1)]
    path.quadraticCurveTo(column * gap, here, (column + 0.5) * gap, (here + next) / 2)
    from = next
  }
  path.lineTo(width, from)
  path.lineTo(width, height + CELLAR)
  path.closePath()
  return path
}

export function drawWater(pen: CanvasRenderingContext2D, surface: Surface, paints: Paints, sky: number): void {
  const layers = STACK.map((_, layer) => layer).reverse()
  if (surface.waves) {
    pen.globalAlpha = 0.6
    for (const layer of layers) {
      if (thickOf(surface.tops, layer) < 0.5) continue
      pen.fillStyle = paints.far[layer] ?? 'transparent'
      pen.fill(outline(surface, layer, 'far'))
    }
    pen.globalAlpha = 1
  }
  for (const layer of layers) {
    const thick = thickOf(surface.tops, layer)
    if (thick < 0.5) continue
    const path = outline(surface, layer, 'near')
    pen.fillStyle = paints.skin[layer] ?? 'transparent'
    pen.fill(path)
    const body = pen.createLinearGradient(0, sky, 0, surface.height)
    body.addColorStop(0, paints.body[layer] ?? 'transparent')
    body.addColorStop(1, paints.deep[layer] ?? 'transparent')
    pen.fillStyle = body
    pen.save()
    let moved = 0
    for (const [down, strength] of VEILS) {
      if (down > thick) break
      pen.translate(0, down - moved)
      moved = down
      pen.globalAlpha = strength
      pen.fill(path)
    }
    pen.restore()
  }
}
