// Shares as areas. A tile too small for its name keeps it for the tip; whoever draws the map names the colours under it.
import type { Amount } from '@/components/charts/types'
import { squarify } from '@/lib/squarify'
import { useWidth } from '@/lib/width'

interface TreemapProps {
  parts: readonly Amount[]
  height: number
  says: (part: Amount, share: number) => string
  /** the second line of a tile */
  note: (part: Amount) => string
}
const ROOM = { width: 74, height: 58 }

export function Treemap({ parts, height, says, note }: TreemapProps) {
  const [box, width] = useWidth<HTMLDivElement>()
  const list = parts.filter(part => part.value > 0).toSorted((one, two) => two.value - one.value)
  const total = list.reduce((sum, part) => sum + part.value, 0)
  const tiles = squarify(
    list.map(part => part.value),
    { x: 0, y: 0, width, height },
  )
  return (
    <div
      className="treemap"
      ref={box}
      style={{ height }}
      role="img"
      aria-label={list.map(part => says(part, part.value / total)).join(', ')}
    >
      {list.map((part, at) => {
        const tile = tiles[at]
        if (!tile) return null
        const roomy = tile.width > ROOM.width && tile.height > ROOM.height
        return (
          <i
            key={part.key}
            style={{ left: tile.x, top: tile.y, width: tile.width, height: tile.height, '--b': part.hue }}
            data-tip={says(part, part.value / total)}
          >
            {roomy && (
              <span>
                <b>{part.label}</b>
                {note(part)}
              </span>
            )}
          </i>
        )
      })}
    </div>
  )
}
