// What moves between two stops: a commit on the street, and after the jobs their marks on their way to the tower. It has
// a layer of its own, so the city under it is not drawn again while something drives.
import type { Position } from '@/lib/geometry'
import { useEffect, useRef } from 'react'
import type { Tour } from '@/modules/how/tour'
import { spotOf, wayOf, type City } from '@/lib/city'
import { calm } from '@/lib/dom'
import { warmHue } from '@/lib/warmth'
import { measured } from '@/lib/measured'

const [DRIVE_MS, FRAMES, HIGH] = [1250, 36, 9]
/** starts and stops gently */
const eased = (time: number) => (time < 0.5 ? 4 * time ** 3 : 1 - (-2 * time + 2) ** 3 / 2)

interface Trip {
  key: string
  places: Position[]
  hue?: number
}
function tripsOf(plan: City, tour: Tour): Trip[] {
  const { open, order, index } = tour
  const before = order[index - 1] ?? ''
  const jobs = plan.rooms.map(room => room.key)
  if (jobs.includes(open)) {
    if (jobs.includes(before)) return []
    return plan.rooms.map(room => ({ key: room.key, places: (plan.ways[room.key] ?? []).slice(0, -1).concat(room.door) }))
  }
  if (jobs.includes(before)) {
    const most = Math.max(...plan.strands.map(one => one.marks))
    return plan.strands.map(one => ({ key: one.key, places: one.places, hue: warmHue(one.marks / most) }))
  }
  const places = plan.ways[open]
  return places ? [{ key: open, places }] : []
}

function Rider({ plan, trip }: { plan: City; trip: Trip }) {
  const rider = useRef<SVGGElement>(null)
  useEffect(() => {
    const way = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    way.setAttribute('d', wayOf(trip.places))
    const long = way.getTotalLength()
    const frames = Array.from({ length: FRAMES + 1 }, (_, index) => {
      const { x, y } = spotOf(plan.view, way.getPointAtLength(long * eased(index / FRAMES)), HIGH)
      return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`, opacity: index === FRAMES ? 0 : 1 }
    })
    const drive = rider.current?.animate(frames, { duration: DRIVE_MS, fill: 'both' })
    return () => {
      drive?.cancel()
    }
  }, [plan, trip])
  return (
    <g ref={rider} className={trip.hue === undefined ? 'rider' : 'rider marks'} {...measured({ hue: trip.hue })}>
      <ellipse className="under" cy={HIGH} rx="8" ry="3.6" />
      <circle className="ball" r="7.5" />
      <circle className="shine" cx="-2.4" cy="-2.8" r="2.3" />
    </g>
  )
}

export function Drive({ plan, tour }: { plan: City; tour: Tour }) {
  if (!tour.trip || !tour.begun || calm()) return null
  return (
    <svg className="city-drive" viewBox={`0 0 ${plan.width} ${plan.height}`} aria-hidden="true">
      {tripsOf(plan, tour).map(trip => (
        <Rider key={`${tour.trip}-${trip.key}`} plan={plan} trip={trip} />
      ))}
    </svg>
  )
}
