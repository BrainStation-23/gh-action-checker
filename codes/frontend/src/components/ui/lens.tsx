// Liquid glass: the rim of a pane bends what lies behind it. A displacement map of a rounded box is drawn once and used by
// every pane of that shape (after the "Liquid Glass Sheet" of transitions.dev, MIT). Only Chromium bends a backdrop, and
// only a machine with a pointer and some cores is asked to; everyone else keeps the plain frosted glass.
import { useEffect, useState } from 'react'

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
  { id: 'lens-bar', width: 1200, height: 56, radius: 28, rim: 15, bend: 9 },
  { id: 'lens-sheet', width: 640, height: 460, radius: 26, rim: 22, bend: 16 },
]
const LONGEST = 320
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
  for (let at = 0; at < canvas.width * canvas.height; at++) {
    const x = ((at % canvas.width) + 0.5) / scale - middleX
    const y = (Math.floor(at / canvas.width) + 0.5) / scale - middleY
    const across = Math.max(0, Math.abs(x) - middleX + radius)
    const down = Math.max(0, Math.abs(y) - middleY + radius)
    const length = Math.hypot(across, down) || 1
    const depth = Math.min(1, Math.max(0, radius - length) / rim)
    const push = (1 - depth) ** 2 * (STILL - 1)
    image.data[at * 4] = STILL - Math.sign(x) * (across / length) * push
    image.data[at * 4 + 1] = STILL - Math.sign(y) * (down / length) * push
    image.data[at * 4 + 2] = STILL
    image.data[at * 4 + 3] = 255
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
          <feDisplacementMap in="SourceGraphic" in2="map" scale={(2 * bend) / width} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      ))}
    </svg>
  )
}
