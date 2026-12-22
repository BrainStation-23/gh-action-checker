// One whole cut into its parts, side by side.
import type { Amount } from '@/components/charts/types'

export function StackBar({ parts, says }: { parts: readonly Amount[]; says: (part: Amount, share: number) => string }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0)
  const list = parts.filter(part => part.value > 0)
  return (
    <div className="stack-bar" role="img" aria-label={list.map(part => says(part, part.value / total)).join(', ')}>
      {list.map(part => (
        <i key={part.key} style={{ flexGrow: part.value, '--b': part.hue }} data-tip={says(part, part.value / total)} />
      ))}
    </div>
  )
}

export const Legend = ({ parts }: { parts: readonly Pick<Amount, 'key' | 'label' | 'hue'>[] }) => (
  <p className="key">
    {parts.map(part => (
      <span key={part.key}>
        <i style={{ '--b': part.hue }} />
        {part.label}
      </span>
    ))}
  </p>
)
