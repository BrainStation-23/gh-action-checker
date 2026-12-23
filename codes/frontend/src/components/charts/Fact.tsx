// A figure on a card in its own colour. One that is a share of a whole is filled that far with water.
import { Water } from '@/components/charts/Water'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { callout, type Callout } from '@/lib/callout'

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
}

export const Fact = ({ icon, label, value, note, hue, share, term, card }: FactProps) => (
  <li className="fact" data-full={share !== undefined || undefined} style={{ '--b': hue }} {...(card && callout({ hue, ...card }))}>
    {share !== undefined && <Water share={share} />}
    <p>
      <span className={term && 'term'} data-term={term} tabIndex={term ? 0 : undefined}>
        {label}
      </span>
      <span className="hue">
        <Icon name={icon} />
      </span>
    </p>
    <b className="figure">
      <Rolling text={value} />
    </b>
    <small>{note}</small>
  </li>
)
