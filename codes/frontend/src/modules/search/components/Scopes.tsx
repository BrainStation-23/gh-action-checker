// Where to look: every kind of thing that matched, with how many, one at a time or all together.
import { Icon } from '@/components/ui/icon'
import { useWords } from '@/lib/words'
import { GROUP_ICON, type Group } from '@/modules/search/lib/entries'

interface ScopesProps {
  counts: readonly (readonly [group: Group, count: number])[]
  scope: Group | null
  onScope: (scope: Group | null) => void
}
export function Scopes({ counts, scope, onScope }: ScopesProps) {
  const { t, digits } = useWords()
  const all = counts.reduce((sum, [, count]) => sum + count, 0)
  const chips = [
    { key: null, icon: 'all', label: t('seek.all'), count: all },
    ...counts.map(([group, count]) => ({ key: group, icon: GROUP_ICON[group], label: t(`seek.group.${group}`), count })),
  ]
  return (
    <div className="seg finder-scopes" role="group" aria-label={t('seek.scope')}>
      {chips.map(({ key, icon, label, count }) => (
        <button
          key={key ?? ''}
          type="button"
          aria-pressed={key === scope}
          data-testid={`search-scope-${key ?? 'all'}`}
          onPointerDown={event => {
            event.preventDefault()
          }}
          onClick={() => {
            onScope(key)
          }}
        >
          <Icon name={icon} />
          <span>{label}</span>
          <small>{digits(count)}</small>
        </button>
      ))}
    </div>
  )
}
