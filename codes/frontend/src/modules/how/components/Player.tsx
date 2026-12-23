// The controls of the walk: play, one step back or on, how fast, and a line with one piece for each stop.
import { Button } from '@/components/ui/button'
import type { Tour } from '@/modules/how/tour'
import type { How } from '@/lib/dto'
import { useAtFoot } from '@/lib/dock'
import { measured } from '@/lib/measured'
import { useWords } from '@/lib/words'

export function Player({ how, tour }: { how: How; tour: Tour }) {
  const { translate, num } = useWords()
  const atFoot = useAtFoot<HTMLDivElement>()
  const { order, index, playing, part, open } = tour
  const parts = how.stops[open]?.parts.length ?? 1
  const next = how.stops[order[index + 1] ?? '']?.title
  return (
    <div ref={atFoot} className="player glass">
      <span className="rim" />
      <Button look="solid" icon={playing ? 'pause' : 'play'} data-testid="how-play" onClick={tour.play}>
        {translate(playing ? 'how.pause' : tour.begun ? 'how.resume' : 'how.play')}
      </Button>
      <Button
        look="quiet"
        icon="prev"
        aria-label={translate('previous')}
        disabled={index === 0}
        data-testid="how-previous"
        onClick={() => {
          tour.step(-1)
        }}
      />
      <ol className="track-line" aria-hidden="true">
        {order.map((key, place) => (
          <li
            key={key}
            data-tip={how.stops[key]?.title}
            onClick={() => {
              tour.go(key)
            }}
          >
            <i {...measured({ full: place < index ? 1 : place === index ? (part + 1) / parts : 0 })} />
          </li>
        ))}
      </ol>
      <Button
        look="quiet"
        icon="next"
        aria-label={next ? `${translate('next')}: ${next}` : translate('next')}
        disabled={index === order.length - 1}
        data-testid="how-next"
        onClick={() => {
          tour.step(1)
        }}
      />
      <Button
        look="quiet"
        className="speed"
        aria-label={translate('how.speed', { n: num(tour.speed) })}
        data-testid="how-speed"
        onClick={tour.faster}
      >
        {translate('how.times', { n: num(tour.speed) })}
      </Button>
    </div>
  )
}
