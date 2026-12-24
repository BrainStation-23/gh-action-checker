// The filters of a page on one bar of glass above everything they change. It stays while the page passes under it.
import { Filtering, type FilteringProps } from '@/components/ui/filtering'
import { useStuck } from '@/lib/dom'
import { useWords } from '@/lib/words'

export function FilterBar(props: FilteringProps) {
  const { translate } = useWords()
  const bar = useStuck<HTMLDivElement>()
  return (
    <>
      <i className="filter-top" aria-hidden="true" />
      <div className="filter-bar glass" ref={bar} role="group" aria-label={translate('filters')}>
        <i className="rim" aria-hidden="true" />
        <Filtering {...props} />
      </div>
    </>
  )
}
