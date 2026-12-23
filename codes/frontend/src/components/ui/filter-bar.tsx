// The filters of a page on one bar of glass above everything they change. It stays while the page passes under it.
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Rolling } from '@/components/ui/rolling'
import { useStuck } from '@/lib/dom'
import { useWords } from '@/lib/words'

interface FilterBarProps {
  /** how many are left of how many */
  count: string
  /** something is filtered out */
  narrowed: boolean
  /** where the bar is, for the names of its buttons */
  from: string
  onClear: () => void
  children: ReactNode
}
export function FilterBar({ count, narrowed, from, onClear, children }: FilterBarProps) {
  const { translate } = useWords()
  const bar = useStuck<HTMLDivElement>()
  return (
    <>
      <i className="filter-top" aria-hidden="true" />
      <div className="filter-bar glass" ref={bar} role="group" aria-label={translate('filters')}>
        <i className="rim" aria-hidden="true" />
        <div className="filters">
          {children}
          {narrowed && (
            <Button look="quiet" icon="undo" data-testid={`${from}-clear`} onClick={onClear}>
              {translate('clear')}
            </Button>
          )}
          <span className="count" role="status">
            <Rolling text={count} />
          </span>
        </div>
      </div>
    </>
  )
}
