// One soft solid and the light all solids of a picture share: from above down a wall, across a top, and the shade below.
import '@/styles/solids.css'
import { Fragment } from 'react'
import { topPath, wallPath, type Spot, type View, type Wall } from '@/lib/solids'
import { measured } from '@/lib/measured'

export const Light = ({ id }: { id: string }) => (
  <defs>
    <linearGradient id={`${id}-fall`} x2="0" y2="1">
      <stop className="fall-high" />
      <stop className="fall-mid" offset="0.55" />
      <stop className="fall-low" offset="1" />
    </linearGradient>
    <linearGradient id={`${id}-shine`} x2="0.8" y2="1">
      <stop className="shine-high" />
      <stop className="shine-low" offset="1" />
    </linearGradient>
    <linearGradient id={`${id}-rim`} x2="0" y2="1">
      <stop className="rim-far" />
      <stop className="rim-near" offset="1" />
    </linearGradient>
  </defs>
)

interface SolidProps {
  /** the picture whose light falls on it */
  light: string
  /** its own name in that picture */
  name: string | number
  view: View
  outline: readonly Spot[]
  /** the furthest first */
  walls: readonly Wall[]
  lift: number
}
export function Solid({ light, name, view, outline, walls, lift }: SolidProps) {
  const top = topPath(view, outline, lift)
  return (
    <>
      {walls.map((wall, place) => {
        const [paint, path] = [`${light}-${name}-${place}`, wallPath(view, wall, lift)]
        return (
          <Fragment key={place}>
            <linearGradient id={paint}>
              {wall.glows.map(glow => (
                <stop
                  key={glow.share}
                  className="shade"
                  offset={glow.share.toFixed(3)}
                  {...measured({ light: Math.round(glow.light * 100) })}
                />
              ))}
            </linearGradient>
            <path className="wall" d={path} fill={`url(#${paint})`} />
            <path d={path} fill={`url(#${light}-fall)`} />
          </Fragment>
        )
      })}
      <path className="top" d={top} />
      <path className="edge" d={top} fill={`url(#${light}-shine)`} stroke={`url(#${light}-rim)`} />
    </>
  )
}
