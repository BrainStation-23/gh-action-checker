// A road with a stop for every step, turning back at the end of a row. What is done is lit, from a cool sky to a dawn.
// Where there is no room for three stops side by side it runs straight down.
import type { Position } from '@/lib/geometry'
import { Icon } from '@/components/ui/icon'
import { callout, type Callout } from '@/lib/callout'
import { measured } from '@/lib/measured'
import { warmOnRoad } from '@/lib/warmth'
import { useWidth } from '@/lib/width'

export interface Stop {
  key: string
  label: string
  note: string
  icon: string
  state: string
  lit: boolean
  /** what begins at this stop */
  flag?: string
  card: Callout
}

const [COLUMN, ROW, TOP, FOOT] = [148, 138, 50, 92]
const LEAST_COLUMNS = 3
const EDGE = 2
const GAP = 48

/** Row by row, every second one backwards, so the road never jumps. */
function pointsOf(count: number, columns: number, step: number): Position[] {
  return Array.from({ length: count }, (_, index) => {
    const [row, place] = [Math.floor(index / columns), index % columns]
    return { x: ((row % 2 ? columns - 1 - place : place) + 0.5) * step, y: TOP + row * ROW }
  })
}
function legOf(from: Position, to: Position, step: number): string {
  if (from.y === to.y) return `M${from.x} ${from.y}H${to.x}`
  const outwards = from.x > step ? 1 : 0
  return `M${from.x} ${from.y}a${Math.min(step / 2 - EDGE, ROW / 2)} ${ROW / 2} 0 0 ${outwards} 0 ${ROW}`
}

export function Road({ stops, label }: { stops: readonly Stop[]; label: string }) {
  const [watch, width] = useWidth<HTMLDivElement>()
  const most = Math.max(1, Math.floor(width / COLUMN))
  const down = most < LEAST_COLUMNS
  // rows of the same length, so none ends with a stop alone
  const columns = Math.max(1, Math.ceil(stops.length / Math.ceil(stops.length / most)))
  const step = width / columns
  const points = pointsOf(stops.length, columns, step)
  const hue = (index: number) => warmOnRoad(stops.length > 1 ? index / (stops.length - 1) : 1)
  const legs = points.slice(1).map((to, index) => ({ to: index + 1, path: legOf(points[index] ?? to, to, step) }))
  const height = (points.at(-1)?.y ?? 0) + FOOT
  return (
    <div
      ref={watch}
      className={down ? 'road' : 'road px-tall'}
      data-down={down || undefined}
      {...measured({ tall: down ? undefined : height })}
    >
      {!down && (
        <svg width={width} height={height} aria-hidden="true">
          {legs.map(({ to, path }) => (
            <path key={to} d={path} />
          ))}
          {legs.map(({ to, path }) => stops[to]?.lit && <path key={to} d={path} data-lit className={hue(to)} {...measured({ i: to })} />)}
        </svg>
      )}
      <ol aria-label={label}>
        {stops.map((stop, index) => (
          <li
            key={stop.key}
            data-state={stop.state}
            className={`${down ? '' : 'px-left px-top px-wide'} ${hue(index)}`}
            {...(!down && measured({ left: points[index]?.x, top: points[index]?.y, breadth: step - GAP }))}
            {...callout({ hue: hue(index), ...stop.card })}
          >
            {stop.flag && <em>{stop.flag}</em>}
            <span className="mark">
              <Icon name={stop.icon} />
            </span>
            <p>
              <b>{stop.label}</b>
              <small>{stop.note}</small>
            </p>
          </li>
        ))}
      </ol>
    </div>
  )
}
