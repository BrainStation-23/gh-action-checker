// What to fix, item by item: how much of it is there, what it gives back, and what the check still misses.
import type { ReactNode } from 'react'
import { Coded } from '@/components/ui/coded'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import type { DigestMark, DigestPart } from '@/lib/dto'
import { measured } from '@/lib/measured'
import { Link } from '@/lib/router'
import { percentOf, markHue } from '@/modules/reports/lib/digest'

interface FixesProps {
  part: DigestPart
  /** what stands at the end of an item's name */
  tick?: (mark: DigestMark) => ReactNode
}
export function Fixes({ part, tick }: FixesProps) {
  return (
    <ol className="fixes">
      {part.marks.map((mark, place) => (
        <li key={mark.key} className={markHue(mark)} {...measured({ i: place })}>
          <header>
            <span className="hue">
              <Icon name={mark.icon ?? 'tag'} />
            </span>
            <h3>
              {mark.href ? <Link href={mark.href}>{mark.name}</Link> : mark.name}
              {tick?.(mark)}
            </h3>
            <b className="figure">
              <Rolling text={mark.note ?? ''} />
            </b>
            <span className="fix-track">
              <i className="pc-wide" {...measured({ breadth: percentOf(mark.value) })} data-point />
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
