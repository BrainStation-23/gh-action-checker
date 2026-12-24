// Every filter of a list behind one button: the filters on one side, the values of the one that is open on the other, and a
// search that goes through the values of all of them at once.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { FilterValues, type Hit } from '@/components/ui/filter-values'
import { Icon } from '@/components/ui/icon'
import { isFound } from '@/components/ui/option'
import { Rolling } from '@/components/ui/rolling'
import { isTheirs, useDismiss } from '@/lib/dom'
import type { Veil } from '@/lib/enums.generated'
import { isScale, isSet, leaving, wanting, type Field } from '@/lib/filters'
import { hasAll } from '@/lib/has-all'
import { showRow, standOver } from '@/lib/over'
import { useWords } from '@/lib/words'

interface PanesProps {
  fields: readonly Field[]
  /** the filter that is open */
  here: Field
  /** where the filters are, for the names of their buttons */
  from: string
  /** how many are left of how many */
  count: string
  countTells?: Veil | undefined
  onOpen: (key: string) => void
  onSet: (key: string, values: string[]) => void
}

/** So many values are shown for what is typed; who looks for more types on. */
const MOST = 60
const hitsOf = (field: Field): Hit[] => (isScale(field) ? [] : field.options.map(option => ({ field, option })))
/** A value is found by its own name, or by the name of its filter before it. */
const isHit = ({ field, option }: Hit, query: string) =>
  isFound(option, query) || isFound({ ...option, label: `${field.label} ${option.label}` }, query)
const STEPS: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 }
const TURNS: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowLeft: -1 }

function Panes({ fields, here, from, count, countTells, onOpen, onSet }: PanesProps) {
  const { translate, digits } = useWords()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const typed = query.trim()
  const hits = (typed ? fields.flatMap(hitsOf).filter(hit => isHit(hit, typed)) : hitsOf(here)).slice(0, MOST)
  const named = typed ? fields.filter(isScale).find(field => hasAll(typed, field.label)) : undefined
  const scale = isScale(here) && !typed ? here : hits.length ? undefined : named
  /* a finger would only get a keyboard over the list */
  useEffect(() => {
    if (matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    showRow(document.getElementById(`${id}-${active}`))
  }, [active, id])
  const open = (key: string) => {
    onOpen(key)
    setQuery('')
    setActive(0)
  }
  const pick = ({ field, option }: Hit) => {
    onSet(field.key, wanting(field.picked, option.value))
  }
  const leave = ({ field, option }: Hit) => {
    onSet(field.key, leaving(field.picked, option.value))
  }
  const keys = (event: KeyboardEvent) => {
    if (isTheirs(event)) return
    const [step, turn] = [STEPS[event.key], query ? undefined : TURNS[event.key]]
    const hit = hits[active]
    if (step && hits.length) setActive((active + step + hits.length) % hits.length)
    else if (turn) open(fields[(fields.indexOf(here) + turn + fields.length) % fields.length]?.key ?? here.key)
    else if (event.key === 'Enter' && hit) (event.shiftKey ? leave : pick)(hit)
    else return
    event.preventDefault()
  }
  return (
    <>
      <label className="field">
        <Icon name="search" />
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-expanded="true"
          aria-controls={id}
          aria-activedescendant={hits[active] && `${id}-${active}`}
          aria-label={translate('filter.search')}
          placeholder={translate('filter.search')}
          data-testid={`${from}-filter-search`}
          value={query}
          onKeyDown={keys}
          onChange={event => {
            setQuery(event.target.value)
            setActive(0)
          }}
        />
      </label>
      <div className="filter-panes">
        <div className="filter-fields" role="group" aria-label={translate('filters')}>
          {fields.map(field => {
            const found = typed ? hitsOf(field).filter(hit => isHit(hit, typed)).length : 0
            const chosen = isScale(field) ? Number(isSet(field)) : field.picked.length
            const isHere = typed ? field === scale : field === here
            return (
              <button
                key={field.key}
                type="button"
                aria-pressed={isHere}
                data-off={(typed && !found && field !== named) || undefined}
                data-testid={`${from}-field-${field.key}`}
                onClick={() => {
                  open(field.key)
                }}
              >
                <Icon name={field.icon} />
                <span>{field.label}</span>
                {chosen > 0 && <b className="sum">{digits(chosen)}</b>}
                {typed && found > 0 && <small>{digits(found)}</small>}
              </button>
            )
          })}
        </div>
        {scale ? (
          <div className="filter-scale" key={scale.key}>
            {scale.pane}
          </div>
        ) : (
          <FilterValues
            key={typed ? '' : here.key}
            id={id}
            hits={hits}
            label={typed ? translate('filters') : here.label}
            query={typed}
            active={active}
            from={from}
            onReach={setActive}
            onPick={pick}
            onLeave={leave}
          />
        )}
      </div>
      <p className="filter-left" role="status" data-tells={countTells}>
        <Rolling text={count} />
      </p>
    </>
  )
}

interface MenuProps extends Omit<PanesProps, 'here'> {
  /** the key of the open filter, or null while the menu is shut */
  opened: string | null
  button: Ref<HTMLButtonElement>
  onClose: () => void
}
export function FilterMenu({ opened, button, onClose, ...panes }: MenuProps) {
  const { translate, digits } = useWords()
  const { fields, from, onOpen } = panes
  const box = useDismiss<HTMLDivElement>(opened !== null, onClose)
  const chosen = fields.filter(isSet).length
  const first = fields.find(isSet) ?? fields[0]
  if (!first) return null
  return (
    <div className="select" ref={box}>
      <button
        ref={button}
        type="button"
        className={`btn plain ${chosen ? 'set' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={opened !== null}
        data-testid={`${from}-filters`}
        onClick={() => {
          if (opened === null) onOpen(first.key)
          else onClose()
        }}
      >
        <Icon name="filter" />
        <span>{translate('filters')}</span>
        {chosen > 0 && (
          <b className="sum">
            <Rolling text={digits(chosen)} />
          </b>
        )}
        <Icon name="chevron" className="caret" />
      </button>
      {opened !== null && (
        <div ref={standOver} className="menu-box filter-box" role="dialog" aria-label={translate('filters')}>
          <Panes {...panes} here={fields.find(field => field.key === opened) ?? first} />
        </div>
      )}
    </div>
  )
}
