// The few things to do next, in order: each bar starts where the one before it ends.
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import type { DigestPart } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { at, markHue } from '@/modules/reports/lib/digest'

export function Steps({ part }: { part: DigestPart }) {
  const { digits, num } = useWords()
  return (
    <ol className="next-steps">
      {part.marks.map((mark, place) => (
        <li key={mark.key} style={{ '--b': markHue(mark), '--i': place }}>
          <span className="hue">
            <Icon name={mark.icon ?? 'tag'} />
          </span>
          <p>
            <span>{`${digits(place + 1)}. ${mark.name}`}</span>
            <small>{mark.note}</small>
          </p>
          <span className="next-track">
            <i className="had" style={{ width: at(mark.start) }} />
            <i style={{ left: at(mark.start), width: at((mark.value ?? 0) - (mark.start ?? 0)) }} data-point />
            <small style={{ left: at(mark.value) }}>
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
