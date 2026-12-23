// A whole split into ordered steps: a rounded bar each, on a track.
import { Rolling } from '@/components/ui/rolling'
import { callout } from '@/lib/callout'
import { measured } from '@/lib/measured'

export interface Pill {
  key: string
  label: string
  note: string
  value: number
  text: string
}

export function Pills({ pills, share, hue }: { pills: readonly Pill[]; share: (part: number) => string; hue: string }) {
  const total = Math.max(
    1,
    pills.reduce((sum, pill) => sum + pill.value, 0),
  )
  const most = Math.max(1, ...pills.map(pill => pill.value))
  return (
    <ul className={`pills ${hue}`}>
      {pills.map((pill, index) => (
        <li
          key={pill.key}
          {...callout({
            hue,
            title: pill.label,
            value: pill.text,
            note: [pill.note, share(pill.value / total)].join(', '),
            share: pill.value / total,
          })}
        >
          <p>
            {pill.label}
            <small>{pill.note}</small>
          </p>
          <span className="track">
            {pill.value > 0 && <i className="pc-wide" {...measured({ breadth: (pill.value / most) * 100, i: index })} />}
          </span>
          <b>
            <Rolling text={pill.text} />
          </b>
          <small>
            <Rolling text={share(pill.value / total)} />
          </small>
        </li>
      ))}
    </ul>
  )
}
