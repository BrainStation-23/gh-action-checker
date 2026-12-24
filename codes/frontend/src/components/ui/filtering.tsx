// Narrowing a list, the same on every page: one line with the search and the button of all filters, and under it what is asked.
import { useCallback, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { FilterMenu } from '@/components/ui/filter-menu'
import { FilterPills } from '@/components/ui/filter-pills'
import { Rolling } from '@/components/ui/rolling'
import { isSet, type Field } from '@/lib/filters'
import { useWords } from '@/lib/words'

export interface FilteringProps {
  fields: readonly Field[]
  /** where the filters are, for the names of their buttons */
  from: string
  /** how many are left of how many */
  count: string
  /** something is filtered out */
  narrowed: boolean
  onSet: (key: string, values: string[]) => void
  onClear: () => void
  /** before the button of the filters */
  lead?: ReactNode
  /** after it */
  children?: ReactNode
  /** at the end of the line */
  tail?: ReactNode
}
export function Filtering({ fields, from, count, narrowed, onSet, onClear, lead, children, tail }: FilteringProps) {
  const { translate } = useWords()
  const [opened, setOpened] = useState<string | null>(null)
  const close = useCallback(() => {
    setOpened(null)
  }, [])
  const isAsked = fields.some(isSet)
  const clear = (
    <Button look="quiet" icon="undo" data-testid={`${from}-clear`} onClick={onClear}>
      {translate('clear')}
    </Button>
  )
  return (
    <div className="filtering">
      <div className="filter-line">
        {lead}
        <FilterMenu fields={fields} from={from} count={count} opened={opened} onOpen={setOpened} onClose={close} onSet={onSet} />
        {children}
        {narrowed && !isAsked && clear}
        <span className="count" role="status">
          <Rolling text={count} />
        </span>
        {tail}
      </div>
      {isAsked && (
        <div className="asked-line">
          <FilterPills fields={fields} from={from} onOpen={setOpened} onSet={onSet} />
          {clear}
        </div>
      )}
    </div>
  )
}
