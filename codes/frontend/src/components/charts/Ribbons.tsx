// What went where: a bar per kind on each side, and between them ribbons as thick as what passed.
import { useId, useState } from 'react'
import { Counted } from '@/components/charts/Counted'
import { callout, plainCallout } from '@/lib/callout'
import { useGlide } from '@/lib/glide'
import { measured } from '@/lib/measured'
import { flowOf, ribbonPath, type Move, type Stand } from '@/lib/ribbons'
import { useWidth } from '@/lib/width'

interface Look {
  label: string
  hue: string
}
interface RibbonsProps<From extends string, To extends string> {
  moves: readonly Move<From, To>[]
  order: { from: readonly From[]; to: readonly To[] }
  from: (key: From) => Look
  to: (key: To) => Look
  heads: readonly [from: string, to: string]
  amount: (value: number) => string
  says: (from: string, to: string, value: number, share: number) => string
}
const HEIGHT = 300
const GAP = 16
const BAR = 9

export function Ribbons<From extends string, To extends string>(props: RibbonsProps<From, To>) {
  const { moves, order, from, to, heads, amount, says } = props
  const [watch, width] = useWidth<HTMLDivElement>()
  const [hot, setHot] = useState('')
  const id = useId()
  const box = { height: HEIGHT, gap: GAP }
  const real = flowOf(moves, order, box)
  const { total } = real
  const goal = Object.fromEntries(real.ribbons.map(one => [`${one.from}/${one.to}`, one.amount]))
  const now = useGlide(goal)
  const { starts, ends, ribbons } = flowOf(
    real.ribbons.map(({ from: start, to: end }) => ({ from: start, to: end, amount: now[`${start}/${end}`] ?? 0 })),
    order,
    box,
  )
  const standing = new Map<string, number>([
    ...real.starts.map(one => [`from-${one.key}`, one.amount] as const),
    ...real.ends.map(one => [`to-${one.key}`, one.amount] as const),
  ])
  const [left, right] = [BAR, width - BAR]
  const isLit = (...names: string[]) => !hot || names.includes(hot)
  const bar = (stand: Stand<string>, look: Look, side: 'from' | 'to') => {
    const name = `${side}-${stand.key}`
    const last = side === 'to'
    return (
      <g
        key={name}
        className="stand"
        data-dim={
          !isLit(name) && !ribbons.some(one => isLit(`from-${one.from}`, `to-${one.to}`) && (last ? one.to : one.from) === stand.key)
        }
        onPointerEnter={() => {
          setHot(name)
        }}
      >
        <rect
          x={last ? right : 0}
          y={stand.top}
          width={BAR}
          height={Math.max(3, stand.size)}
          rx={BAR / 2}
          className={`filled ${look.hue}`}
        />
        <text x={last ? right - 10 : left + 10} y={stand.top + Math.max(3, stand.size) / 2} dy="0.35em" textAnchor={last ? 'end' : 'start'}>
          {look.label}
          <tspan dx="7">
            <Counted value={standing.get(name) ?? 0} format={amount} />
          </tspan>
        </text>
      </g>
    )
  }
  return (
    <div className="ribbons">
      <p aria-hidden="true">
        <span>{heads[0]}</span>
        <span>{heads[1]}</span>
      </p>
      <div ref={watch} className="px-tall" {...measured({ tall: HEIGHT + 8 })}>
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT + 8}
            role="img"
            aria-label={real.ribbons.map(one => says(from(one.from).label, to(one.to).label, one.amount, one.amount / total)).join('. ')}
            onPointerLeave={() => {
              setHot('')
            }}
          >
            <g className="drawn">
              {ribbons.map(one => {
                const [start, end, name] = [from(one.from), to(one.to), `${id}${one.from}${one.to}`]
                const passed = goal[`${one.from}/${one.to}`] ?? 0
                return (
                  <g key={name}>
                    <linearGradient id={name} gradientUnits="userSpaceOnUse" x1={left} x2={right} y1="0" y2="0">
                      <stop offset="0" className={start.hue} />
                      <stop offset="1" className={end.hue} />
                    </linearGradient>
                    <path
                      className="ribbon"
                      d={ribbonPath(one, left, right)}
                      fill={`url(#${name})`}
                      data-dim={!isLit(`from-${one.from}`, `to-${one.to}`, name)}
                      data-follow
                      {...callout({
                        hue: end.hue,
                        ...plainCallout(says(start.label, end.label, passed, passed / total)),
                        share: passed / total,
                      })}
                      onPointerEnter={() => {
                        setHot(name)
                      }}
                    />
                  </g>
                )
              })}
            </g>
            {starts.map(one => bar(one, from(one.key), 'from'))}
            {ends.map(one => bar(one, to(one.key), 'to'))}
          </svg>
        )}
      </div>
    </div>
  )
}
