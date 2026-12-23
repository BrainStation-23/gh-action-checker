// A line through points and what lies under it. With other days it bends into its new shape day by day: what both have
// moves, what is new opens and what is gone closes where it belongs.
import { useLayoutEffect, useRef } from 'react'
import { bendOf, curvePieces, underOf, type Named, type Pieces } from '@/lib/curve'
import { calm } from '@/lib/dom'

interface DrawnLineProps extends Named {
  base: number
  /** Of the whole chart. A line that is only stretched does not bend. */
  width: number
  pieces?: Pieces
  under: { fill: string; mask?: string }
  stroke?: string
}
interface Shown extends Named {
  path: string
  width: number
}
/* as long as `--move` and on the same curve, so the numbers stay on their points */
const BEND: KeyframeAnimationOptions = { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
const bend = (path: SVGPathElement | null, shapes: readonly string[]) => {
  path?.animate({ d: shapes.map(shape => `path("${shape}")`) }, BEND)
}

export function DrawnLine({ keys, points, base, width, pieces = curvePieces, under, stroke }: DrawnLineProps) {
  const [area, line] = [useRef<SVGPathElement>(null), useRef<SVGPathElement>(null)]
  const before = useRef<Shown | null>(null)
  const path = pieces(points).join('')
  useLayoutEffect(() => {
    const from = before.current
    before.current = { keys, points, path, width }
    if (!from || from.path === path || from.width !== width || calm()) return
    const shapes = bendOf(from, { keys, points }, pieces)
    if (!shapes) return
    bend(line.current, shapes)
    bend(area.current, [underOf(shapes[0], from.points, base), underOf(shapes[1], points, base)])
  })
  return (
    <>
      <path ref={area} className="bends" d={underOf(path, points, base)} {...under} />
      <path ref={line} className="line bends" d={path} stroke={stroke} />
    </>
  )
}
