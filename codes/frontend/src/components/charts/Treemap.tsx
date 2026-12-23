// Shares as areas. A tile says its name and number, in smaller type where it is narrow; the ones too small for both are
// gathered into the last tile, and `AmountList` under the map names every one.
import { measured } from '@/lib/measured'
import { sumOf } from '@/lib/numbers'
import type { Amount } from '@/components/charts/types'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { callout, plainCallout, type Callout } from '@/lib/callout'
import { tilesOf, type TileText } from '@/lib/tiles'
import { useWidth } from '@/lib/width'
import { useWords } from '@/lib/words'

interface TreemapProps {
  parts: readonly Amount[]
  height: number
  says: (part: Amount, share: number) => string
  /** the amount with its unit, and alone */
  note: (value: number) => string
  brief: (value: number) => string
}
/* A narrow map is taller, so its tiles keep the room their names need. */
const NARROW = 520
const TALLER = 1.4
/** the names the callout of the last tile lists */
const LISTED = 9
const REST = 'rest'

const sum = (parts: readonly Amount[]) => sumOf(parts, one => one.value)

export function Treemap({ parts, height, says, note, brief }: TreemapProps) {
  const { translate, full } = useWords()
  const [box, width] = useWidth<HTMLDivElement>()
  const tall = width && width < NARROW ? height * TALLER : height
  const list = parts.filter(part => part.value > 0).toSorted((one, two) => two.value - one.value)
  const total = sum(list)
  const textOf = (part: Amount): TileText => ({
    label: part.label,
    note: note(part.value),
    brief: brief(part.value),
    signed: Boolean(part.icon),
  })
  const restFrom = (from: number): Amount => ({
    key: REST,
    label: translate('more', { count: full(list.length - from) }),
    value: sum(list.slice(from)),
    hue: 'hue-chart-rest',
  })
  const tiles = tilesOf(
    list.map(part => part.value),
    list.map(textOf),
    { x: 0, y: 0, width, height: tall },
    from => textOf(restFrom(from)),
  )
  const own = tiles.length < list.length ? tiles.length - 1 : list.length
  const shown = own < list.length && tiles.length ? [...list.slice(0, own), restFrom(own)] : list
  const cardOf = (part: Amount): Callout => ({
    hue: part.hue,
    ...plainCallout(says(part, part.value / total)),
    ...(part.icon && { icon: part.icon }),
    share: part.value / total,
    ...(part.key === REST && {
      rows: list.slice(own, own + LISTED).map(({ label, value, hue }) => ({ label, value: brief(value), hue })),
    }),
  })
  return (
    <div
      className="treemap px-tall"
      ref={box}
      {...measured({ tall })}
      role="img"
      aria-label={list.map(part => says(part, part.value / total)).join(', ')}
    >
      {shown.map((part, index) => {
        const tile = tiles[index]
        if (!tile) return null
        const { rect, look } = tile
        return (
          <i
            key={part.key}
            data-look={look ?? undefined}
            className={`px-left px-top px-wide px-tall ${part.hue}`}
            {...measured({ left: rect.x, top: rect.y, breadth: rect.width, tall: rect.height })}
            data-follow
            {...callout(cardOf(part))}
          >
            {look && (
              <span>
                <b>
                  {part.icon && look !== 'bare' && <Icon name={part.icon} />}
                  {part.label}
                </b>
                <Rolling text={look === 'wide' ? note(part.value) : brief(part.value)} />
              </span>
            )}
          </i>
        )
      })}
    </div>
  )
}
