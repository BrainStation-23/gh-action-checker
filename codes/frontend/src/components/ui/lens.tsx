// Liquid glass: the rim of the search panel and of a menu bends what lies behind it, by a displacement map of a rounded box that is drawn
// once (after the "Liquid Glass Sheet" of transitions.dev, MIT). A bar does not bend: it lies over every page, and would be
// worked out again on every frame of a scroll. Only Chromium bends a backdrop, and only a machine with a pointer and some
// cores is asked to; everyone else keeps the plain frosted glass.
import { Fragment, useEffect, useState } from 'react'

interface Shape {
  id: string
  width: number
  height: number
  radius: number
  /** how far in the rim bends, and by how much at most, in px */
  rim: number
  bend: number
}
const SHAPES: readonly Shape[] = [
  { id: 'lens-sheet', width: 640, height: 460, radius: 26, rim: 22, bend: 16 },
  { id: 'lens-menu', width: 330, height: 400, radius: 26, rim: 20, bend: 18 },
]
const LONGEST = 600
/** A lens parts the colours of what it bends: how far red, green and blue go, as a share of the whole way. */
const PARTS = [
  { hue: 'red', way: 1, only: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0' },
  { hue: 'green', way: 0.92, only: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0' },
  { hue: 'blue', way: 0.84, only: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' },
] as const
const STILL = 128

interface Agent {
  userAgentData?: { brands?: readonly { brand: string }[] }
}
const bends = () =>
  Boolean((navigator as Agent).userAgentData?.brands?.some(one => one.brand === 'Chromium')) &&
  navigator.hardwareConcurrency >= 4 &&
  matchMedia('(hover: hover) and (pointer: fine)').matches &&
  !matchMedia('(prefers-reduced-transparency: reduce)').matches &&
  !matchMedia('(prefers-contrast: more)').matches

/** Red and green say how far in the rim looks, sideways and down; the middle of the pane stays still. It never looks out:
   there is nothing behind the pane's edge to bend, and the page would show through unblurred. */
function mapOf({ width, height, radius, rim }: Shape): string {
  const canvas = document.createElement('canvas')
  const scale = LONGEST / Math.max(width, height)
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const pen = canvas.getContext('2d')
  if (!pen) return ''
  const image = pen.createImageData(canvas.width, canvas.height)
  const [middleX, middleY] = [width / 2, height / 2]
  for (let index = 0; index < canvas.width * canvas.height; index++) {
    const x = ((index % canvas.width) + 0.5) / scale - middleX
    const y = (Math.floor(index / canvas.width) + 0.5) / scale - middleY
    const across = Math.max(0, Math.abs(x) - middleX + radius)
    const down = Math.max(0, Math.abs(y) - middleY + radius)
    const length = Math.hypot(across, down) || 1
    const depth = Math.min(1, Math.max(0, radius - length) / rim)
    const push = (1 - depth) ** 2 * (STILL - 1)
    image.data[index * 4] = STILL - Math.sign(x) * (across / length) * push
    image.data[index * 4 + 1] = STILL - Math.sign(y) * (down / length) * push
    image.data[index * 4 + 2] = STILL
    image.data[index * 4 + 3] = 255
  }
  pen.putImageData(image, 0, 0)
  return canvas.toDataURL('image/png')
}

/** Drawn when the browser has nothing else to do: until then the panes are plain frosted glass. */
export function Lens() {
  const [maps, setMaps] = useState<readonly (Shape & { map: string })[]>([])
  useEffect(() => {
    if (!bends()) return undefined
    const idle = requestIdleCallback(() => {
      setMaps(SHAPES.map(shape => ({ ...shape, map: mapOf(shape) })))
    })
    return () => {
      cancelIdleCallback(idle)
    }
  }, [])
  useEffect(() => {
    document.documentElement.classList.toggle('lens', maps.length > 0)
  }, [maps])
  if (!maps.length) return null
  return (
    <svg className="sr" width="0" height="0" aria-hidden="true">
      {maps.map(({ id, map, bend, width }) => (
        <filter key={id} id={id} x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
          <feImage href={map} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map" />
          {PARTS.map(({ hue, way, only }) => (
            <Fragment key={hue}>
              <feDisplacementMap
                in="SourceGraphic"
                in2="map"
                scale={(2 * bend * way) / width}
                xChannelSelector="R"
                yChannelSelector="G"
                result={`${hue}-bent`}
              />
              <feColorMatrix in={`${hue}-bent`} values={only} result={hue} />
            </Fragment>
          ))}
          <feBlend in="red" in2="green" mode="screen" result="two" />
          <feBlend in="two" in2="blue" mode="screen" />
        </filter>
      ))}
    </svg>
  )
}
