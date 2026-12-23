// The small sign beside a chart's name: what the chart shows, how to read it, and what to do with it.
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import { useWords } from '@/lib/words'

const PARTS = ['what', 'read', 'do'] as const

/** Its words are `hint.<name>.what`, `.read` and `.do`. A chart that has none gets no sign. */
export function Hint({ name, title }: { name: string | undefined; title: string }) {
  const { translate, has } = useWords()
  if (!name || !has(`hint.${name}.what`)) return null
  const lines = PARTS.map(part => ({ label: translate(`hint.${part}`), text: translate(`hint.${name}.${part}`) }))
  return (
    <button
      type="button"
      className="hint"
      data-stays
      data-testid={`hint-${name}`}
      aria-label={translate('hint.about', { title })}
      aria-describedby="tip"
      {...callout({ title, icon: 'help', lines })}
    >
      <Icon name="help" />
    </button>
  )
}
