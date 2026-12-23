// How wide a text will be in the page's own font, so a chart knows what fits before it draws.
let pen: CanvasRenderingContext2D | null = null
const known = new Map<string, number>()
/* a font that arrives late may be a little wider than the one it replaces */
const SLACK = 1.04

/** Width in px of `text` at `size` rem. */
export function textWidth(text: string, size: number, weight: number): number {
  const root = getComputedStyle(document.documentElement)
  const font = `${weight} ${size * Number.parseFloat(root.fontSize)}px ${getComputedStyle(document.body).fontFamily}`
  const key = `${font}|${text}`
  const before = known.get(key)
  if (before !== undefined) return before
  pen ??= document.createElement('canvas').getContext('2d')
  if (!pen) return text.length * size * 10
  pen.font = font
  const width = pen.measureText(text).width * SLACK
  known.set(key, width)
  return width
}
