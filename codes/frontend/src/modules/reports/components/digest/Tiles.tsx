// Short facts side by side: an icon in its colour, a name, a number, and a word on it.
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import type { DigestPart } from '@/lib/dto'
import { markHue } from '@/modules/reports/lib/digest'
import { measured } from '@/lib/measured'

const emptyOf = (count: number, across: number): number => (across - (count % across)) % across
/** How many stand beside each other at most, so that the last row is as full as it can be. */
const acrossOf = (count: number): number => {
  if (count < 5) return count
  return emptyOf(count, 3) < emptyOf(count, 4) ? 3 : 4
}

export const Tiles = ({ part }: { part: DigestPart }) => (
  <ul className="digest-tiles" {...measured({ across: acrossOf(part.marks.length) })}>
    {part.marks.map((mark, place) => (
      <li key={mark.key} className={markHue(mark)} {...measured({ i: place })}>
        <span className="hue">
          <Icon name={mark.icon ?? 'tag'} />
        </span>
        <p>
          <span>{mark.name}</span>
          <small>{mark.note}</small>
        </p>
        {mark.text && (
          <b>
            <Rolling text={mark.text} />
          </b>
        )}
      </li>
    ))}
  </ul>
)
