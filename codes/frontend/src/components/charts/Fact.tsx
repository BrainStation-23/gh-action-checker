// A figure on a card in its own colour. One that is a share of a whole is filled that far with water.
import { Water } from '@/components/charts/Water'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { callout, type Callout } from '@/lib/callout'
import type { Veil } from '@/lib/enums.generated'

export interface FactProps {
  icon: string
  label: string
  value: string
  note: string
  hue: string
  /** 0 to 1: how full the card is */
  share?: number
  /** a word of the glossary the label is explained by */
  term?: string
  card?: Callout
  /** what its figure counts, when that can be hidden */
  counts?: Veil
  noteTells?: Veil
}

export const Fact = ({ icon, label, value, note, hue, share, term, card, counts, noteTells }: FactProps) => (
  <li className={`fact ${hue}`} data-full={share !== undefined || undefined} {...(card && callout({ hue, ...card }))}>
    {share !== undefined && <Water share={share} />}
    <p>
      <span className={term && 'term'} data-term={term} tabIndex={term ? 0 : undefined}>
        {label}
      </span>
      <span className="hue">
        <Icon name={icon} />
      </span>
    </p>
    <b className="figure" data-counts={counts}>
      <Rolling text={value} />
    </b>
    <small data-tells={noteTells}>{note}</small>
  </li>
)
