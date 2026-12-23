// The names over the city. They are the buttons of the picture, so it works by keyboard and is read out in order.
import { Icon } from '@/components/ui/icon'
import type { Tour } from '@/modules/how/tour'
import { LANE_HIGH, PAD_HIGH, PLATE_HIGH, spotOf, type City } from '@/lib/city'
import type { How } from '@/lib/dto'
import { measured } from '@/lib/measured'
import { useWords } from '@/lib/words'

/** how far over its place a name hangs, and over a lane and the tower */
const [OVER, OVER_LANE, OVER_TOWER, UNDER] = [62, 88, 34, 40]

interface TagsProps {
  how: How
  plan: City
  tour: Tour
  marks: Record<string, number>
}
export function Tags({ how, plan, tour, marks }: TagsProps) {
  const { translate, site } = useWords()
  const placeOf = (key: string) => {
    const room = plan.rooms.find(one => one.key === key)
    if (room) return { ...spotOf(plan.view, room.exit, PLATE_HIGH + LANE_HIGH), over: OVER_LANE }
    const spot = spotOf(plan.view, plan.pads[key] ?? { x: 0, y: 0 }, PAD_HIGH)
    if (plan.front.includes(key)) return { ...spot, over: -UNDER }
    return { ...spot, over: key === 'scoreboard' ? plan.tower + OVER_TOWER : OVER }
  }
  const share = (part: number, whole: number) => (part / whole) * 100
  return (
    <div className="tags">
      {tour.order.map(key => {
        const { x, y, over } = placeOf(key)
        const state = tour.index === tour.order.indexOf(key) ? 'now' : tour.begun && tour.index < tour.order.indexOf(key) ? 'next' : ''
        return (
          <button
            key={key}
            type="button"
            className={`tag ${over < 0 ? 'below' : ''} ${state} pc-left pc-top`}
            {...measured({ left: share(x, plan.width), top: share(y - over, plan.height) })}
            aria-pressed={key === tour.open}
            data-testid={`how-stop-${key}`}
            onClick={() => {
              tour.go(key)
            }}
          >
            <Icon name={site.flow.icons[key] ?? 'route'} />
            <span>{how.stops[key]?.title ?? key}</span>
            {marks[key] ? <b>{translate('marks.n', { n: marks[key] })}</b> : null}
          </button>
        )
      })}
    </div>
  )
}
