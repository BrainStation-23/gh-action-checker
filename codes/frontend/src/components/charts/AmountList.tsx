// Every amount by name with its sign, number and share: what a picture has no room to say.
import { useState } from 'react'
import type { Amount } from '@/components/charts/types'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'

interface AmountListProps {
  parts: readonly Amount[]
  label: string
  amount: (value: number) => string
  share: (part: number) => string
  /** the words of the button that opens the rest of the list on a small screen */
  all: string
  testid: string
}
/** How many names a small screen starts with, as `.amount-list` in styles/activity.css hides the others. */
const FIRST = 8

export function AmountList({ parts, label, amount, share, all, testid }: AmountListProps) {
  const [open, setOpen] = useState(false)
  const list = parts.filter(part => part.value > 0)
  const total = list.reduce((sum, part) => sum + part.value, 0)
  return (
    <div className="amount-list" data-open={open || list.length <= FIRST}>
      <ul aria-label={label}>
        {list.map(part => (
          <li key={part.key} style={{ '--b': part.hue }}>
            <i />
            {part.icon && <Icon name={part.icon} />}
            <span>{part.label}</span>
            <b>
              <Rolling text={amount(part.value)} />
            </b>
            <small>
              <Rolling text={share(part.value / total)} />
            </small>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="btn quiet"
        data-testid={testid}
        onClick={() => {
          setOpen(true)
        }}
      >
        <Icon name="down" />
        {all}
      </button>
    </div>
  )
}
