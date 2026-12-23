// The way of one commit, as a small city seen from above. Every stop is a place in it, every scored item a block as tall
// as its marks, and what a job decides leaves it as a strand as thick as those marks.
import { useId, useMemo } from 'react'
import { Light, Solid } from '@/components/charts/Solid'
import { CityThing } from '@/modules/how/components/CityThings'
import { Laid, Rising } from '@/modules/how/components/CityParts'
import type { Tour } from '@/modules/how/tour'
import { liftOf } from '@/lib/blocks'
import { callout } from '@/lib/callout'
import { floorOf, laneOf, LANE_HIGH, padOf, PLATE_HIGH, seatsOf, shapeOf, wayOf, type City as Plan, type Room, type Slab } from '@/lib/city'
import type { How } from '@/lib/dto'
import { measured } from '@/lib/measured'
import { topPath, type View } from '@/lib/solids'
import { warmHue } from '@/lib/warmth'
import { useWords } from '@/lib/words'

export interface Built {
  key: string
  title: string
  marks: number
  /** 0 to 1: its marks beside those of the item that is worth the most */
  share: number
  icon: string
  /** where in the run it is decided */
  stop: number
  part: number
}

const raised = (view: View, high: number): View => ({ ...view, y: view.y - high })
const STATES = ['next', 'now', 'done'] as const
const stateOf = (tour: Tour, key: string) => STATES[1 + Math.sign(tour.index - tour.order.indexOf(key))] ?? 'next'

/** What stands on the ground darkens it a little. */
const Shadow = ({ view, slab }: { view: View; slab: Slab }) => <path className="shadow" d={topPath(view, shapeOf(slab).outline, -7)} />

function Streets({ plan, tour }: { plan: Plan; tour: Tour }) {
  const { translate } = useWords()
  const [from, to] = [plan.back[0], plan.back[1]]
  return (
    <g transform={floorOf(plan.view)}>
      <path className="street back" d={wayOf(plan.back)} />
      {from && to && (
        <text className="again" x={(from.x + to.x) / 2} y={from.y + 17}>
          {translate('how.again')}
        </text>
      )}
      {Object.entries(plan.ways).map(([key, places]) => (
        <path key={key} className="street" d={wayOf(places)} />
      ))}
      {plan.strands.map(strand => (
        <path
          key={strand.key}
          className="strand"
          d={wayOf(strand.places)}
          {...measured({ hue: warmHue(strand.marks / Math.max(...plan.strands.map(one => one.marks))), thick: strand.thick })}
        />
      ))}
      {tour.begun &&
        Object.entries(plan.ways)
          .filter(([key]) => stateOf(tour, key) !== 'next')
          .map(([key, places]) => <path key={key} className="street lit" d={wayOf(places)} pathLength="1" />)}
    </g>
  )
}

interface CityProps {
  how: How
  plan: Plan
  tour: Tour
  built: readonly Built[]
}
function Lane({ id, room, ...city }: CityProps & { id: string; room: Room }) {
  const { translate, num } = useWords()
  const { how, plan, tour, built } = city
  const [onPlate, onLane] = [raised(plan.view, PLATE_HIGH), raised(plan.view, PLATE_HIGH + LANE_HIGH)]
  const lane = shapeOf(laneOf(room))
  const mine = built.filter(one => tour.order[one.stop] === room.key)
  /* the tall ones at the back, so every top is seen */
  const tallest = mine.toSorted((one, two) => two.marks - one.marks)
  const blocks = seatsOf(room, mine.length).flatMap((seat, index) => (tallest[index] ? [{ one: tallest[index], seat }] : []))
  const isUp = (one: Built) => !tour.begun || tour.index > one.stop || (tour.index === one.stop && tour.part >= one.part)
  return (
    <g
      className={`room ${stateOf(tour, room.key)}`}
      onClick={() => {
        tour.go(room.key)
      }}
    >
      <Solid light={id} name={`room-${room.key}`} view={onPlate} outline={lane.outline} walls={lane.walls} lift={LANE_HIGH} />
      {blocks.map(({ one, seat }) => {
        const { outline, walls } = shapeOf(seat)
        const lift = liftOf(one.share)
        const card = {
          title: one.title,
          value: translate('marks.n', { n: one.marks }),
          icon: one.icon,
          note: how.stops[room.key]?.title ?? '',
        }
        return (
          <g key={one.key} className="block tint" {...measured({ hue: warmHue(one.share) })} data-follow {...callout(card)}>
            <Rising id={`${id}-${one.key}`} view={onLane} walls={walls} lift={lift} down={!isUp(one)}>
              <Solid light={id} name={one.key} view={onLane} outline={outline} walls={walls} lift={lift} />
              <Laid view={onLane} place={seat} high={lift} icon={one.icon} figure={num(one.marks)} />
            </Rising>
          </g>
        )
      })}
    </g>
  )
}

export function City(city: CityProps) {
  const { how, plan, tour, built } = city
  const id = useId()
  const { view, width, height, pads, rooms } = plan
  const plate = useMemo(() => shapeOf(plan.plate), [plan])
  const cron = how.stops.trigger?.parts.find(part => part.run.startsWith('cron'))?.run ?? ''
  const placesOf = (front: boolean) =>
    tour.order
      .filter(key => pads[key] && plan.front.includes(key) === front)
      .map(key => (
        <CityThing
          key={key}
          name={key}
          id={id}
          view={view}
          place={pads[key] ?? plan.plate}
          state={stateOf(tour, key)}
          tour={tour}
          built={built}
          cron={cron}
        />
      ))
  return (
    <svg className={tour.begun ? 'city solids begun' : 'city solids'} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <Light id={id} />
      <Streets plan={plan} tour={tour} />
      {[plan.plate, ...Object.values(pads).map(padOf)].map(slab => (
        <Shadow key={`${slab.x} ${slab.y}`} view={view} slab={slab} />
      ))}
      {placesOf(false)}
      <g className="plate">
        <Solid light={id} name="plate" view={view} outline={plate.outline} walls={plate.walls} lift={PLATE_HIGH} />
      </g>
      {rooms.map(room => (
        <Lane key={room.key} id={id} room={room} {...city} />
      ))}
      {placesOf(true)}
    </svg>
  )
}
