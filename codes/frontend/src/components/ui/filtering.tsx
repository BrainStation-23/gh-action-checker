// Narrowing a list, the same on every page: one line with the search and the button of all filters, and under it what is asked.
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { FilterMenu } from '@/components/ui/filter-menu'
import { FilterPills } from '@/components/ui/filter-pills'
import { KeptFilters } from '@/components/ui/kept-filters'
import { Rolling } from '@/components/ui/rolling'
import type { Veil } from '@/lib/enums.generated'
import { isSet, type Field } from '@/lib/filters'
import { useWords } from '@/lib/words'

export interface FilteringProps {
  fields: readonly Field[]
  /** where the filters are, for the names of their buttons */
  from: string
  /** how many are left of how many */
  count: string
  /** what the count tells of a person, when it can be hidden */
  countTells?: Veil | undefined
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
export function Filtering({ fields, from, count, countTells, narrowed, onSet, onClear, lead, children, tail }: FilteringProps) {
  const { translate } = useWords()
  const [opened, setOpened] = useState<string | null>(null)
  const close = useCallback(() => {
    setOpened(null)
  }, [])
  const button = useRef<HTMLButtonElement>(null)
  /* the button that was pressed goes away with what it cleared: the focus would fall to the start of the page */
  const keepFocus = () => {
    button.current?.focus({ preventScroll: true })
  }
  const isAsked = fields.some(isSet)
  const clear = (
    <Button
      look="quiet"
      icon="undo"
      data-testid={`${from}-clear`}
      onClick={() => {
        keepFocus()
        onClear()
      }}
    >
      {translate('clear')}
    </Button>
  )
  return (
    <div className="filtering">
      <div className="filter-line">
        {lead}
        <FilterMenu
          fields={fields}
          from={from}
          count={count}
          countTells={countTells}
          opened={opened}
          button={button}
          onOpen={setOpened}
          onClose={close}
          onSet={onSet}
        />
        <KeptFilters />
        {children}
        {narrowed && !isAsked && clear}
        <span className="count" role="status" data-tells={countTells}>
          <Rolling text={count} />
        </span>
        {tail}
      </div>
      {isAsked && (
        <div className="asked-line">
          <FilterPills fields={fields} from={from} onOpen={setOpened} onSet={onSet} onGone={keepFocus} />
          {clear}
        </div>
      )}
    </div>
  )
}
