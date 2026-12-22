// A figure on a tile lit in its own colour.
import { Icon } from '@/components/ui/icon'

export interface FactProps {
  icon: string
  label: string
  value: string
  note: string
  hue: string
  /** the figure's share of a whole, drawn as a line under it */
  share?: number
}
export const Fact = ({ icon, label, value, note, hue, share }: FactProps) => (
  <li className="fact" style={{ '--b': hue }}>
    <p>
      {label}
      <span className="hue">
        <Icon name={icon} />
      </span>
    </p>
    <b className="figure">{value}</b>
    <small>{note}</small>
    {share !== undefined && (
      <span className="share" aria-hidden="true">
        <i style={{ scale: `${Math.min(1, share)} 1` }} />
      </span>
    )}
  </li>
)
