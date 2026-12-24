// One part of the site as a card: its name, a figure that is true now, a small picture of its data, and what is in it.
import { useId, type ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { callout, type Callout } from '@/lib/callout'
import { curveOf, underOf, type Point } from '@/lib/curve'
import type { Veil } from '@/lib/enums.generated'
import { measured } from '@/lib/measured'
import { pageHue } from '@/lib/pages'
import { Link } from '@/lib/router'
import { warm } from '@/lib/warmth'
import { useWords } from '@/lib/words'

interface TileProps {
  href: string
  /** also the key of its name and of what is in it */
  icon: string
  size: string
  figure?: string
  unit?: string
  /** what the figure counts, when that can be hidden */
  counts?: Veil
  children?: ReactNode
}

export function Tile({ href, icon, size, figure, unit, counts, children }: TileProps) {
  const { translate } = useWords()
  return (
    <li className={`tile ${size} ${pageHue(icon)}`}>
      <Link href={href} data-testid={`home-${icon}`}>
        <span className="tile-name">
          <span className="hue">
            <Icon name={icon} />
          </span>
          <b>{translate(`nav.${icon}`)}</b>
          <Icon name="next" className="goes-to" />
        </span>
        <span className="tile-says">{translate(`seek.page.${icon}`)}</span>
        {figure !== undefined && (
          <span className="tile-figure">
            <b className="figure" data-counts={counts}>
              <Rolling text={figure} counts />
            </b>
            <small>{unit}</small>
          </span>
        )}
        {children && <span className="tile-art">{children}</span>}
      </Link>
    </li>
  )
}

interface Bar {
  key: string | number
  share: number
  hue?: string
  /** its amount over it, its sign under it, and what the callout says of it */
  text?: string
  icon?: string
  card?: Callout
}
const Ends = ({ ends: [first, last] }: { ends: readonly [string, string] }) => (
  <span className="mini-ends">
    <span>{first}</span>
    <span>{last}</span>
  </span>
)

/** With more columns than this their amounts, and then their signs, would touch; the callouts still have them. */
const MOST_SAID = 12
const MOST_SIGNS = 20
interface MiniBarsProps {
  bars: readonly Bar[]
  /** the first and the last day of the row */
  ends?: readonly [string, string]
}
/** Small columns; the callout is the page's own. A column without a colour of its own is as warm as it is tall. */
export function MiniBars({ bars, ends }: MiniBarsProps) {
  const said = bars.length <= MOST_SAID && bars.some(bar => bar.text)
  return (
    <span className="mini-chart" aria-hidden="true">
      <span className="mini-bars" data-said={said || undefined}>
        {bars.map(({ key, share, hue, text, card }, index) => {
          const colour = hue ?? warm(share)
          return (
            <span key={key} {...(card && callout({ hue: colour, ...card }))}>
              <i data-point className={`pc-tall ${colour}`} {...measured({ tall: Math.max(6, share * 100), i: index })}>
                {said && text && <b>{text}</b>}
              </i>
            </span>
          )
        })}
      </span>
      {bars.length <= MOST_SIGNS && bars.some(bar => bar.icon) && (
        <span className="mini-signs">
          {bars.map(({ key, icon }) => (
            <span key={key}>{icon && <Icon name={icon} />}</span>
          ))}
        </span>
      )}
      {ends && <Ends ends={ends} />}
    </span>
  )
}

const [WIDE, HIGH] = [240, 56]
export function MiniLine({ values, ends }: { values: readonly number[]; ends: readonly [string, string] }) {
  const id = useId()
  const most = Math.max(1, ...values)
  const step = WIDE / Math.max(1, values.length - 1)
  const points = values.map((value, index): Point => [index * step, HIGH - 3 - (value / most) * (HIGH - 8)])
  const line = curveOf(points)
  return (
    <span className="mini-chart" aria-hidden="true">
      <svg className="mini-line" viewBox={`0 0 ${WIDE} ${HIGH}`} preserveAspectRatio="none">
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" className="hued" stopOpacity="0.32" />
          <stop offset="1" className="hued" stopOpacity="0" />
        </linearGradient>
        <path fill={`url(#${id})`} d={underOf(line, points, HIGH)} />
        <path className="line" d={line} vectorEffect="non-scaling-stroke" />
      </svg>
      <Ends ends={ends} />
    </span>
  )
}
