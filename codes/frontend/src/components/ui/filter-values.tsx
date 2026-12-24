// The values of one filter, or what was typed for among the values of all of them. A press asks for a value, its sign at the
// end leaves it out; on the keyboard that is Enter, and Enter with Shift.
import { Fragment } from 'react'
import { Icon } from '@/components/ui/icon'
import { OptionBody, useWhose, type Option } from '@/components/ui/option'
import { callout } from '@/lib/callout'
import type { ChoiceField } from '@/lib/filters'
import { useWords } from '@/lib/words'

export interface Hit {
  field: ChoiceField
  option: Option
}
type State = 'in' | 'out' | 'none'
const stateOf = ({ field, option }: Hit): State =>
  field.picked.includes(option.value) ? 'in' : field.picked.includes(`-${option.value}`) ? 'out' : 'none'
const SIGN: Readonly<Record<State, string>> = { in: 's-pass', out: 'close', none: '' }

interface ValuesProps {
  id: string
  hits: readonly Hit[]
  /** what the values are of */
  label: string
  /** typed for: each value stands under the name of its filter */
  query: string
  active: number
  from: string
  onReach: (index: number) => void
  onPick: (hit: Hit) => void
  onLeave: (hit: Hit) => void
}
type RowProps = Pick<ValuesProps, 'query' | 'from' | 'onPick' | 'onLeave'> & { id: string; hit: Hit; active: boolean; onReach: () => void }

function Row({ id, hit, query, active, from, onReach, onPick, onLeave }: RowProps) {
  const { translate } = useWords()
  const { field, option } = hit
  const { line, card } = useWhose()(option, query)
  const state = stateOf(hit)
  return (
    <li
      id={id}
      role="option"
      aria-selected={state !== 'none'}
      data-state={state}
      data-active={active || undefined}
      data-none={option.count === 0 || undefined}
      data-testid={`${from}-${field.key}-${option.value}`}
      onPointerMove={() => {
        if (!active) onReach()
      }}
      onPointerDown={event => {
        event.preventDefault()
      }}
      onClick={event => {
        const isLeft = event.target instanceof Element && event.target.closest('.leave')
        if (isLeft) onLeave(hit)
        else onPick(hit)
      }}
      {...card}
    >
      <i className="tick-box" aria-hidden="true">
        {SIGN[state] && <Icon name={SIGN[state]} />}
      </i>
      {state === 'out' && <span className="sr">{translate('filter.not')}</span>}
      <OptionBody option={option} line={line} />
      <i className="leave" data-testid={`${from}-${field.key}-${option.value}-leave`} {...callout({ title: translate('filter.leave') })}>
        <Icon name="leave" />
      </i>
    </li>
  )
}

/** The heading a value stands under: its filter while something is typed, its own group otherwise. */
const headingOf = ({ field, option }: Hit, query: string) => (query ? field.label : (option.group ?? ''))

export function FilterValues({ id, hits, label, query, active, from, onReach, onPick, onLeave }: ValuesProps) {
  const { translate } = useWords()
  return (
    <ul role="listbox" id={id} aria-label={label} aria-multiselectable="true" className="filter-values">
      {hits.map((hit, index) => {
        const before = hits[index - 1]
        const heading = headingOf(hit, query)
        return (
          <Fragment key={`${hit.field.key}/${hit.option.value}`}>
            {heading && (!before || headingOf(before, query) !== heading) && (
              <li className="menu-group" role="presentation">
                {heading}
              </li>
            )}
            <Row
              id={`${id}-${index}`}
              hit={hit}
              query={query}
              active={index === active}
              from={from}
              onReach={() => {
                onReach(index)
              }}
              onPick={onPick}
              onLeave={onLeave}
            />
          </Fragment>
        )
      })}
      {!hits.length && <li className="none">{translate('select.none')}</li>}
    </ul>
  )
}
