// The city, the names over it, the card that tells the open stop and the player, as one card of the page.
import { useMemo, type KeyboardEvent } from 'react'
import { City, type Built } from '@/modules/how/components/City'
import { Drive } from '@/modules/how/components/Drive'
import { Player } from '@/modules/how/components/Player'
import { StepCard } from '@/modules/how/components/StepCard'
import { Tags } from '@/modules/how/components/Tags'
import { useTour } from '@/modules/how/tour'
import { cityOf, spotOf } from '@/lib/city'
import type { How } from '@/lib/dto'
import { itemIcon } from '@/lib/results'
import { warmHue } from '@/lib/warmth'
import { useWords } from '@/lib/words'

/** Every scored item at the stop and the part that decide it; one that several stops decide stands at the last of them. */
function builtOf(how: How, order: readonly string[], icon: (key: string) => string): Built[] {
  const most = Math.max(1, ...how.scoring.items.map(item => item.marks))
  const found = how.scoring.items.flatMap(item => {
    const places = order.flatMap((key, stop) =>
      (how.stops[key]?.parts ?? []).flatMap((part, at) => (item.key in part.items ? [{ stop, part: at }] : [])),
    )
    const place = places.at(-1)
    return place ? [{ key: item.key, title: item.title, marks: item.marks, share: item.marks / most, icon: icon(item.key), ...place }] : []
  })
  return found.sort((one, two) => one.stop - two.stop || one.part - two.part)
}

/** What the height and the colour of a block say, on one small block for each number of marks there is. */
function Key({ built }: { built: readonly Built[] }) {
  const { t, num } = useWords()
  const sizes = [...new Map(built.map(one => [one.marks, one.share]))].sort(([one], [two]) => one - two)
  return (
    <p className="city-key">
      <span aria-hidden="true">
        {sizes.map(([marks, share]) => (
          <i key={marks} style={{ '--share': share, '--hue': `${warmHue(share)}deg` }}>
            {num(marks)}
          </i>
        ))}
      </span>
      {t('how.key')}
    </p>
  )
}

const KEYS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 }

export function Scene({ how }: { how: How }) {
  const { t, site } = useWords()
  const { stages } = site.flow
  const order = useMemo(() => stages.flat(), [stages])
  const tour = useTour(how, order)
  const built = useMemo(() => builtOf(how, order, key => itemIcon(site, key)), [how, order, site])
  const { plan, marks } = useMemo(() => {
    const marks = Object.fromEntries(
      order.map((key, stop) => [key, built.filter(one => one.stop === stop).reduce((sum, one) => sum + one.marks, 0)]),
    )
    const jobs = stages.findIndex(stage => stage.length > 1)
    const plan = cityOf({
      before: stages.slice(0, jobs).flat(),
      jobs: (stages[jobs] ?? []).map(key => ({ key, marks: marks[key] ?? 0 })),
      after: stages.slice(jobs + 1).flat(),
    })
    return { plan, marks }
  }, [stages, order, built])
  const room = plan.rooms.find(one => one.key === tour.open)
  const spot = spotOf(plan.view, room ?? plan.pads[tour.open] ?? plan.plate)
  const press = (event: KeyboardEvent) => {
    const by = KEYS[event.key]
    if (!by) return
    event.preventDefault()
    tour.step(by)
  }
  return (
    <section className="scene-card" id="way" aria-label={t('how.path')} onKeyDown={press}>
      <div className="window" style={{ '--fx': (spot.x / plan.width).toFixed(3), '--fy': (spot.y / plan.height).toFixed(3) }}>
        <div className="ground" style={{ '--wide': plan.width, '--high': plan.height }}>
          <City how={how} plan={plan} tour={tour} built={built} />
          <Drive plan={plan} tour={tour} />
          <Tags how={how} plan={plan} tour={tour} marks={marks} />
          <Key built={built} />
        </div>
      </div>
      <Player how={how} tour={tour} />
      <StepCard how={how} tour={tour} marks={marks[tour.open] ?? 0} />
      <p className="sr">{t('how.desc', { stops: order.map(key => how.stops[key]?.title ?? key).join(', ') })}</p>
    </section>
  )
}
