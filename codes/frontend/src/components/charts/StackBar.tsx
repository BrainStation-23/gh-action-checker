// One whole cut into its parts, side by side. A part of nothing stays, without any room, so that it can grow again.
import type { Amount } from '@/components/charts/types'
import { Icon } from '@/components/ui/icon'
import { callout, plainCallout } from '@/lib/callout'
import { measured } from '@/lib/measured'

export function StackBar({ parts, says }: { parts: readonly Amount[]; says: (part: Amount, share: number) => string }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0)
  const list = parts.filter(part => part.value > 0)
  return (
    <div className="stack-bar" role="img" aria-label={list.map(part => says(part, part.value / total)).join(', ')}>
      {parts.map(part => (
        <i
          key={part.key}
          data-none={!part.value || undefined}
          className={`grows ${part.hue}`}
          {...measured({ grow: part.value })}
          {...callout({ hue: part.hue, ...plainCallout(says(part, part.value / (total || 1))), share: part.value / (total || 1) })}
        />
      ))}
    </div>
  )
}

export const Legend = ({ parts }: { parts: readonly Pick<Amount, 'key' | 'label' | 'hue' | 'icon'>[] }) => (
  <p className="key">
    {parts.map(part => (
      <span key={part.key}>
        <i className={part.hue} />
        {part.icon && <Icon name={part.icon} />}
        {part.label}
      </span>
    ))}
  </p>
)
