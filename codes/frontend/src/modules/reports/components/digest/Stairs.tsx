// Marks as stairs: each item goes on where the one before it stopped, down from 100 or up to it.
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { callout } from '@/lib/callout'
import type { DigestMark, DigestPart } from '@/lib/dto'
import { percentOf, markHue } from '@/modules/reports/lib/digest'
import { measured } from '@/lib/measured'

function Step({ mark, place }: { mark: DigestMark; place: number }) {
  const { start = 0, value = 0 } = mark
  const [low, high] = [Math.min(start, value), Math.max(start, value)]
  const hue = markHue(mark)
  return (
    <li
      data-quiet={mark.hue ? true : undefined}
      className={hue}
      {...measured({ i: place })}
      {...callout({ title: mark.name, value: mark.text ?? '', note: mark.note ?? '', hue, icon: mark.icon ?? '' })}
    >
      <p>
        <span className="hue">
          <Icon name={mark.icon ?? 'tag'} />
        </span>
        <span>
          {mark.name}
          {mark.note && <small>{mark.note}</small>}
        </span>
      </p>
      <span className="stair-track">
        <i
          className="pc-left pc-wide"
          {...measured({ left: percentOf(low), breadth: percentOf(high - low) })}
          data-point
          data-down={value < start || undefined}
        />
      </span>
      <b>
        <Rolling text={mark.text ?? ''} />
      </b>
    </li>
  )
}

export function Stairs({ part, score }: { part: DigestPart; score?: DigestMark | undefined }) {
  const falls = (part.marks[0]?.value ?? 0) < (part.marks[0]?.start ?? 0)
  const whole = score && (
    <li className={`stair-whole hue-${score.hue ?? 'grey'}`} {...measured({ i: falls ? part.marks.length : 0 })}>
      <p>
        <span className="hue">
          <Icon name="medal" />
        </span>
        <span>
          {score.name}
          <small>{score.note}</small>
        </span>
      </p>
      <span className="stair-track">
        <i className="px-left pc-wide" {...measured({ left: 0, breadth: percentOf(score.value) })} data-point />
      </span>
      <b>
        <Rolling text={score.text ?? ''} />
      </b>
    </li>
  )
  return (
    <div className="stairs">
      {part.axes && (
        <p className="stair-bands" aria-hidden="true">
          {part.axes.map(band => (
            <span key={band.key} className={`tone-${band.hue ?? 'grey'}`} {...measured({ at: percentOf(band.value) })}>
              <small>
                {band.name} <b>{band.text}</b>
              </small>
            </span>
          ))}
        </p>
      )}
      <ol>
        {!falls && whole}
        {part.marks.map((mark, place) => (
          <Step key={mark.key} mark={mark} place={place + (falls ? 0 : 1)} />
        ))}
        {falls && whole}
      </ol>
    </div>
  )
}
