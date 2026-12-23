// A share as three quarters of a ring: the arc deepens towards its end, where a dot stands. Drawn by CSS alone.
import { Rolling } from '@/components/ui/rolling'
import { callout, type Callout } from '@/lib/callout'
import { measured } from '@/lib/measured'

interface DialProps {
  /** 0 to 1 */
  share: number
  figure: string
  label: string
  note: string
  hue: string
  card: Callout
  /** a word of the glossary the label is explained by */
  term?: string
}
export function Dial({ share, figure, label, note, hue, card, term }: DialProps) {
  return (
    <div className={`ring-dial ${hue}`} {...measured({ v: Math.min(1, Math.max(0, share)) })} {...callout({ hue, ...card, share })}>
      <div className="ring-face" aria-hidden="true">
        <i className="ring-arc" />
        <i className="ring-end" />
        <b className="figure">
          <Rolling text={figure} />
        </b>
      </div>
      <p>
        <span className={term && 'term'} data-term={term} tabIndex={term ? 0 : undefined}>
          {label}
        </span>
        <small>{note}</small>
      </p>
    </div>
  )
}
