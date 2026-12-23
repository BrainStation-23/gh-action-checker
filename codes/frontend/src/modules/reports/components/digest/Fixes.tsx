// What to fix, item by item: how much of it is there, what it gives back, and what the check still misses.
import { Coded } from '@/components/ui/coded'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import type { DigestPart } from '@/lib/dto'
import { Link } from '@/lib/router'
import { at, markHue } from '@/modules/reports/lib/digest'

export function Fixes({ part }: { part: DigestPart }) {
  return (
    <ol className="fixes">
      {part.marks.map((mark, place) => (
        <li key={mark.key} style={{ '--b': markHue(mark), '--i': place }}>
          <header>
            <span className="hue">
              <Icon name={mark.icon ?? 'tag'} />
            </span>
            <h3>{mark.href ? <Link href={mark.href}>{mark.name}</Link> : mark.name}</h3>
            <b className="figure">
              <Rolling text={mark.note ?? ''} />
            </b>
            <span className="fix-track">
              <i style={{ width: at(mark.value) }} data-point />
            </span>
            <small>{mark.text}</small>
          </header>
          <ul>
            {mark.parts?.map(one => (
              <li key={one.key} data-more={one.key === 'more' || undefined}>
                {one.name && <b>{one.name}</b>}
                {one.text && (
                  <span>
                    <Coded>{one.text}</Coded>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}
