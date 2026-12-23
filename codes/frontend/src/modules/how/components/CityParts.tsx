// What the solids of the city can do: rise out of the ground, and carry an icon and a figure on top.
import type { Position } from '@/lib/geometry'
import type { ReactNode } from 'react'
import spriteUrl from '@/sprite.svg?url'
import { layOn } from '@/lib/city'
import { overPath, type View, type Wall } from '@/lib/solids'
import { measured } from '@/lib/measured'

/** of its height, how much of a block that is not built yet is in the ground */
const SUNK = 0.82
const OVER = 120

interface RisingProps {
  id: string
  view: View
  walls: readonly Wall[]
  lift: number
  down: boolean
  children: ReactNode
}
/** Stands in the ground up to its place while `down`. What is under the ground is cut off, so nothing is drawn anew. */
export function Rising({ id, view, walls, lift, down, children }: RisingProps) {
  const wall = walls[0]
  if (!wall) return null
  return (
    <g clipPath={`url(#${id}-over)`}>
      <clipPath id={`${id}-over`}>
        <path d={overPath(view, wall, lift + OVER)} />
      </clipPath>
      <g className="rise" data-down={down || undefined} {...measured({ by: lift * SUNK })}>
        {children}
      </g>
    </g>
  )
}

const [ICON, ASIDE] = [15, 9]
interface LaidProps {
  view: View
  place: Position
  high: number
  icon: string
  figure?: string
}
export function Laid({ view, place, high, icon, figure = '' }: LaidProps) {
  const box = { x: (figure ? -ASIDE : 0) - ICON / 2, y: -ICON / 2, width: ICON, height: ICON }
  return (
    <g className="laid" transform={layOn(view, place, high)}>
      {icon.startsWith('/') ? <image href={icon} {...box} /> : <use href={`${spriteUrl}#${icon}`} {...box} />}
      {figure && <text x={ASIDE}>{figure}</text>}
    </g>
  )
}
