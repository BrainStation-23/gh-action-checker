// The places of the city that are not a job, each with a thing on it that says what happens there.
import type { Position } from '@/lib/geometry'
import type { ReactNode } from 'react'
import { Solid } from '@/components/charts/Solid'
import { Laid, Rising } from '@/modules/how/components/CityParts'
import type { Built } from '@/modules/how/components/City'
import type { Tour } from '@/modules/how/tour'
import { layOn, PAD_HIGH, padOf, RISE, shapeOf, standOn, type Slab } from '@/lib/city'
import { measured } from '@/lib/measured'
import type { View } from '@/lib/solids'
import { warmHue } from '@/lib/warmth'
import { useWords } from '@/lib/words'

interface ThingProps {
  id: string
  /** the top of the place it stands on */
  view: View
  place: Position
  tour: Tour
  built: readonly Built[]
}
const raised = (view: View, high: number): View => ({ ...view, y: view.y - high })

interface BoxProps {
  id: string
  name: string
  view: View
  slab: Slab
  lift: number
  hue?: number
  className?: string
}
function Box({ id, name, view, slab, lift, hue, className = '' }: BoxProps) {
  const { outline, walls } = shapeOf(slab)
  return (
    <g className={hue === undefined ? className : `tint ${className}`} {...measured({ hue })}>
      <Solid light={id} name={name} view={view} outline={outline} walls={walls} lift={lift} />
    </g>
  )
}

const COMMITS = [0.05, 0.25, 0.45, 1]
/** Commits on one another, the newest on top. */
function Commits({ id, view, place }: ThingProps) {
  return COMMITS.map((share, index) => (
    <g key={index} className={index === COMMITS.length - 1 ? 'newest' : undefined}>
      <Box
        id={id}
        name={`commit${index}`}
        view={raised(view, index * 9)}
        slab={{ ...place, wide: 40, deep: 40, round: 14 }}
        lift={7}
        hue={warmHue(share)}
      />
      {index === COMMITS.length - 1 && <Laid view={view} place={place} high={index * 9 + 7} icon="b-git" />}
    </g>
  ))
}

const HOURS = Array.from({ length: 12 }, (_, hour) => hour * 30)
/** The time a run starts by itself, out of "minute hour * * *". */
function hourOf(run: string): { hour: number; minute: number } {
  const [minute, hour] = run
    .replace(/^cron:\s*/, '')
    .split(' ')
    .map(Number)
  return { hour: Number.isFinite(hour) ? (hour ?? 0) : 0, minute: Number.isFinite(minute) ? (minute ?? 0) : 0 }
}
function Clock({ id, view, place, cron }: ThingProps & { cron: string }) {
  const { hour, minute } = hourOf(cron)
  return (
    <>
      <Box id={id} name="clock" view={view} slab={{ ...place, wide: 50, deep: 50, round: 25 }} lift={13} hue={warmHue(0.35)} />
      <g className="dial" transform={layOn(view, place, 13, 0.5)}>
        {HOURS.map(turn => (
          <path key={turn} d="M0 -27V-24" transform={`rotate(${turn})`} />
        ))}
        <path className="hand" d="M0 3V-14" {...measured({ turn: (hour % 12) * 30 + minute / 2 })} />
        <path className="hand quick" d="M0 3V-21" {...measured({ turn: minute * 6 })} />
        <circle r="2.4" />
      </g>
    </>
  )
}

const MOST_TILES = 16
/** Everyone in the list: whose repo changed stands up, the rest stay as they are. */
function People({ id, view, place, tour }: ThingProps) {
  const { site } = useWords()
  const count = Math.max(1, Math.min(MOST_TILES, site.learners))
  const across = Math.ceil(Math.sqrt(count))
  const step = 48 / across
  const stop = tour.order.indexOf('plan')
  const waits = tour.begun && (tour.index < stop || (tour.index === stop && tour.part < 2))
  return Array.from({ length: count }, (_, index) => {
    const [column, row] = [index % across, Math.floor(index / across)]
    const slab = {
      x: place.x + (column - (across - 1) / 2) * step,
      y: place.y + (row - (across - 1) / 2) * step,
      wide: step - 3,
      deep: step - 3,
      round: (step - 3) * 0.3,
    }
    const changed = index % 3 !== 1
    const lift = changed ? 20 : 5
    return (
      <g key={index} className={changed ? 'person' : 'person same'} {...measured({ n: index })}>
        <Rising id={`${id}-person${index}`} view={view} walls={shapeOf(slab).walls} lift={lift} down={changed && waits}>
          <Box id={id} name={`person${index}`} view={view} slab={slab} lift={lift} hue={changed ? warmHue(0.75) : warmHue(0)} />
        </Rising>
      </g>
    )
  })
}

const TOWER = { wide: 44, deep: 44, round: 15 }
function Tower({ id, view, place, tour, built }: ThingProps) {
  const { num } = useWords()
  const stop = tour.order.indexOf('scoreboard')
  const waits = tour.begun && (tour.index < stop || (tour.index === stop && tour.part < 1))
  const total = built.reduce((sum, one) => sum + one.marks, 0)
  return (
    <g className="tower" data-waits={waits || undefined}>
      {built.map((one, index) => {
        const under = built.slice(0, index).reduce((sum, below) => sum + below.marks, 0)
        return (
          <g key={one.key} className="layer" {...measured({ n: index })}>
            <Box
              id={id}
              name={`layer-${one.key}`}
              view={raised(view, under * RISE)}
              slab={{ ...place, ...TOWER }}
              lift={one.marks * RISE}
              hue={warmHue(one.share)}
            />
          </g>
        )
      })}
      <g className="layer total" {...measured({ n: built.length })} transform={layOn(view, place, total * RISE)}>
        <text>{num(total)}</text>
      </g>
    </g>
  )
}

const ROWS = [-9, 0, 9]
function Papers({ id, view, place }: ThingProps) {
  return (
    <>
      {[0, 1, 2].map(index => (
        <Box
          key={index}
          id={id}
          name={`paper${index}`}
          view={raised(view, index * 7)}
          slab={{ x: place.x + (1 - index) * 2.5, y: place.y + (index % 2) * 3 - 1, wide: 46, deep: 38, round: 7 }}
          lift={4}
          className="leaf"
        />
      ))}
      <g className="written" transform={layOn(view, place, 18, 0.5)}>
        {ROWS.map((row, index) => (
          <g key={row}>
            <circle cx={-17} cy={row} r="3" {...measured({ hue: warmHue(index / 2) })} />
            <path d={`M-9 ${row}h${[26, 18, 22][index] ?? 20}`} />
          </g>
        ))}
      </g>
    </>
  )
}

const THICK = [6, 5, 4, 3, 2, 1]
const BARS = [12, 21, 16, 26]
function Screen({ id, view, place }: ThingProps) {
  return (
    <>
      <Box id={id} name="foot" view={view} slab={{ ...place, wide: 34, deep: 16, round: 7 }} lift={4} className="leaf" />
      <g className="screen" transform={standOn(view, place, 7)}>
        {THICK.map(depth => (
          <rect key={depth} className="side" x={-30 + depth} y={-46 - depth} width="60" height="46" rx="8" />
        ))}
        <rect className="glass-face" x="-30" y="-46" width="60" height="46" rx="8" />
        <path className="bar-top" d="M-22 -38h10" />
        {BARS.map((tall, index) => (
          <rect
            key={index}
            className="column tint"
            x={-22 + index * 12}
            y={-8 - tall}
            width="8"
            height={tall}
            rx="3"
            {...measured({ hue: warmHue(index / 3) })}
          />
        ))}
      </g>
    </>
  )
}

interface CityThingProps extends ThingProps {
  name: string
  state: string
  cron: string
}
export function CityThing({ name, state, cron, ...rest }: CityThingProps) {
  const { site } = useWords()
  const { id, view, place, tour } = rest
  const top = raised(view, PAD_HIGH)
  const inside = { ...rest, view: top }
  const things: Record<string, ReactNode> = {
    learner: <Commits {...inside} />,
    trigger: <Clock {...inside} cron={cron} />,
    plan: <People {...inside} />,
    scoreboard: <Tower {...inside} />,
    results: <Papers {...inside} />,
    site: <Screen {...inside} />,
  }
  return (
    <g
      className={`place ${state}`}
      onClick={() => {
        tour.go(name)
      }}
    >
      <Box id={id} name={name} view={view} slab={padOf(place)} lift={PAD_HIGH} className="pad" />
      {things[name] ?? <Laid view={top} place={place} high={0} icon={site.flow.icons[name] ?? 'route'} />}
    </g>
  )
}
