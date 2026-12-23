// The few things to do next, in order: each bar starts where the one before it ends.
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import type { DigestPart } from '@/lib/dto'
import { measured } from '@/lib/measured'
import { useWords } from '@/lib/words'
import { percentOf, markHue } from '@/modules/reports/lib/digest'

export function Steps({ part }: { part: DigestPart }) {
  const { digits, num } = useWords()
  return (
    <ol className="next-steps">
      {part.marks.map((mark, place) => (
        <li key={mark.key} className={markHue(mark)} {...measured({ i: place })}>
          <span className="hue">
            <Icon name={mark.icon ?? 'tag'} />
          </span>
          <p>
            <span>{`${digits(place + 1)}. ${mark.name}`}</span>
            <small>{mark.note}</small>
          </p>
          <span className="next-track">
            <i className="had pc-wide" {...measured({ breadth: percentOf(mark.start) })} />
            <i
              className="pc-left pc-wide"
              {...measured({ left: percentOf(mark.start), breadth: percentOf((mark.value ?? 0) - (mark.start ?? 0)) })}
              data-point
            />
            <small className="pc-left" {...measured({ left: percentOf(mark.value) })}>
              <Rolling text={num((mark.value ?? 0) * 100)} />
            </small>
          </span>
          <b className="figure">
            <Rolling text={mark.text ?? ''} />
          </b>
        </li>
      ))}
    </ol>
  )
}
