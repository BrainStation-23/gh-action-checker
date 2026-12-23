// A menu with icons, logos, counts and a search field once the list is long. One value or many; also a plain
// action menu when `value` is empty.
import { Fragment, useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useWords } from '@/lib/words'
import { Avatar, AvatarStack, type Face } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { callout } from '@/lib/callout'
import { useDismiss } from '@/lib/dom'
import { hasAll } from '@/lib/has-all'
import { showRow, standOver } from '@/lib/over'
import { nameParts } from '@/lib/results'

export interface Option {
  value: string
  label: string
  /** what the button shows once it is the one picked, when the whole label would be too long there */
  short?: string
  icon?: string
  /** the class that gives the icon the colour of what it stands for */
  tone?: string
  /** a person's picture in place of the icon */
  face?: Face
  /** whose it is; their names find it too */
  people?: readonly Face[]
  /** what else tells it apart, quiet under the name */
  note?: string
  count?: number
  /** the heading it stands under; options of one group come one after another */
  group?: string
}
interface Props {
  label: string
  icon: string
  options: Option[]
  value: string[]
  onPick: (value: string[]) => void
  testid: string
  multiple?: boolean
  /** Shown on the button in place of the chosen value. */
  text?: string
  /** with so many options or more there is a search over them */
  searchFrom?: number
  /** The button is a control, the arrow between two steps of the trail, or the step the page is. */
  look?: 'field' | 'arrow' | 'here'
}
const SEARCH_FROM = 9
/** People are looked for by name sooner than a word that stands in plain sight. */
const PEOPLE_FROM = 5
const [NAMED, FACES] = [2, 3]
/** A name without a space, such as a branch's: a narrow menu would break it in two. */
const LONG = /\S{20}/
const LOOKS = { field: 'btn plain', arrow: 'trail-arrow', here: 'trail-here' } as const

const Mark = ({ option }: { option: Option }) => {
  if (option.face) return <Avatar {...option.face} size="sm" />
  return option.icon ? <Icon name={option.icon} {...(option.tone && { className: `st ${option.tone}` })} /> : null
}
/** On the button what belongs to one person wears their face. */
const Picked = ({ option }: { option: Option }) => {
  const [only, another] = option.people ?? []
  return only && !another ? <Avatar {...only} size="sm" /> : <Mark option={option} />
}

const isFound = ({ label, note = '', people = [] }: Option, query: string) =>
  hasAll(query.trim(), label, note, ...people.map(one => one.name))
const nameOf = (face: Face) => nameParts(face.name).name

/** An option with its people: the ones that were typed for first, all of them in its callout. */
function useWhose() {
  const { translate } = useWords()
  return ({ label, icon, note, people }: Option, query: string) => {
    if (!people?.length) return { line: note ?? '', card: {} }
    const typed = query.trim()
    const names = people.map(nameOf)
    const first = typed ? names.toSorted((one, two) => Number(hasAll(typed, two)) - Number(hasAll(typed, one))) : names
    const some = `${first.slice(0, NAMED).join(', ')}${first.length > NAMED ? '…' : ''}`
    return {
      line: [some, note].filter(Boolean).join(' · '),
      card: callout({
        title: label,
        value: translate('learners.n', { n: names.length }),
        note: [names.join(', '), note].filter(Boolean).join(' · '),
        ...(icon && { icon }),
      }),
    }
  }
}

interface RowProps {
  id: string
  option: Option
  query: string
  picked: boolean
  active: boolean
  testid: string
  onReach: () => void
  onPick: () => void
}
function Row({ id, option, query, picked, active, testid, onReach, onPick }: RowProps) {
  const { digits } = useWords()
  const { line, card } = useWhose()(option, query)
  const { value, label, count, people } = option
  return (
    <li
      id={id}
      role="option"
      aria-selected={picked}
      data-active={active || undefined}
      data-none={count === 0 || undefined}
      data-testid={`${testid}-${value}`}
      onPointerMove={() => {
        if (!active) onReach()
      }}
      onPointerDown={event => {
        event.preventDefault()
      }}
      onClick={onPick}
      {...card}
    >
      <Mark option={option} />
      <span>
        {label}
        {line && <small className="whose-line">{line}</small>}
      </span>
      {people && people.length > 0 && <AvatarStack people={people} title={label} most={FACES} />}
      {count !== undefined && (
        <small>
          <Rolling text={digits(count)} />
        </small>
      )}
      {picked && <Icon name="s-pass" className="picked" />}
    </li>
  )
}

const kindsOf = (options: Option[]) => [
  options.some(option => option.face) && 'faces',
  options.some(option => LONG.test(option.label)) && 'long',
  options.some(option => option.people) && 'peopled',
]

export function Select({
  label,
  icon,
  options,
  value,
  onPick,
  testid,
  multiple = false,
  text,
  look = 'field',
  searchFrom = SEARCH_FROM,
}: Props) {
  const { translate, digits } = useWords()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const id = useId()
  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
  }, [])
  const box = useDismiss<HTMLDivElement>(open, close)
  const isWhose = options.some(option => option.people)
  const searches = options.length >= (isWhose ? Math.min(PEOPLE_FROM, searchFrom) : searchFrom)
  const found = options.filter(option => isFound(option, query))
  const chosen = options.filter(option => value.includes(option.value))
  const first = chosen[0]
  const kinds = kindsOf(options)

  const field = useRef<HTMLInputElement>(null)
  const clear = useRef<HTMLButtonElement>(null)
  const toButton = () => box.current?.querySelector('button')?.focus({ preventScroll: true })
  /* once the list has its place: before that the browser would scroll the page to look for the field */
  useEffect(() => {
    if (open) field.current?.focus({ preventScroll: true })
  }, [open])
  useEffect(() => {
    if (open) showRow(document.getElementById(`${id}-${active}`))
  }, [open, active, id])

  const pick = (option: Option | undefined) => {
    if (!option) return
    if (multiple) {
      onPick(value.includes(option.value) ? value.filter(one => one !== option.value) : [...value, option.value])
      return
    }
    onPick([option.value])
    close()
    toButton()
  }
  const start = () => {
    setActive(
      Math.max(
        0,
        options.findIndex(option => value.includes(option.value)),
      ),
    )
    setOpen(true)
  }
  const keys = (event: KeyboardEvent) => {
    const isOnClear = event.target === clear.current
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step) {
      event.preventDefault()
      event.stopPropagation()
      /* back among the rows, so that Enter picks one again */
      if (isOnClear && field.current) field.current.focus({ preventScroll: true })
      else if (isOnClear) toButton()
      if (open) setActive((active + step + found.length) % Math.max(1, found.length))
      else start()
      return
    }
    if (!open) return
    if (event.key === 'Tab' && !event.shiftKey && clear.current && !isOnClear) {
      event.preventDefault()
      clear.current.focus({ preventScroll: true })
      return
    }
    if (event.key === 'Tab') {
      close()
      return
    }
    if (isOnClear) return
    if (event.key !== 'Enter' && (event.key !== ' ' || searches)) return
    event.preventDefault()
    pick(found[active])
  }
  const says = text ?? (chosen.length > 1 ? `${label} · ${digits(chosen.length)}` : (first?.short ?? first?.label ?? label))
  const isSet = multiple && value.length > 0 && !text
  const marked = chosen.length === 1 && (look === 'here' || !text) && (first?.icon || first?.face || first?.people) ? first : undefined
  return (
    <div className="select" data-set={isSet || undefined} ref={box} onKeyDown={keys}>
      <button
        type="button"
        className={`${LOOKS[look]} ${isSet ? 'set' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={text || look === 'arrow' ? label : `${label}: ${says}`}
        aria-current={look === 'here' ? 'page' : undefined}
        data-testid={testid}
        onClick={() => {
          if (open) close()
          else start()
        }}
        {...(open && !searches ? { 'aria-activedescendant': `${id}-${active}`, 'aria-controls': id } : {})}
      >
        {look !== 'arrow' && (marked ? <Picked option={marked} /> : <Icon name={icon} />)}
        {look !== 'arrow' && <span>{(text ?? chosen.length > 1) ? <Rolling text={says} /> : says}</span>}
        <Icon name="chevron" className="caret" />
      </button>
      {isSet && (
        <button
          type="button"
          className="unset"
          aria-label={translate('select.unset', { name: label })}
          data-testid={`${testid}-unset`}
          onClick={() => {
            onPick([])
            close()
            toButton()
          }}
        >
          <Icon name="close" />
        </button>
      )}
      {open && (
        <div ref={standOver} className={['menu-box', ...kinds].filter(Boolean).join(' ')}>
          {searches && (
            <label className="field">
              <Icon name="search" />
              <input
                ref={field}
                type="search"
                role="combobox"
                aria-expanded="true"
                aria-controls={id}
                aria-activedescendant={`${id}-${active}`}
                aria-label={translate('select.search')}
                placeholder={translate('select.search')}
                value={query}
                onChange={event => {
                  setQuery(event.target.value)
                  setActive(0)
                }}
              />
            </label>
          )}
          <ul role="listbox" id={id} aria-label={label} aria-multiselectable={multiple}>
            {found.map((option, index) => (
              <Fragment key={option.value}>
                {option.group && option.group !== found[index - 1]?.group && (
                  <li className="menu-group" role="presentation">
                    {option.group}
                  </li>
                )}
                <Row
                  id={`${id}-${index}`}
                  option={option}
                  query={query}
                  picked={value.includes(option.value)}
                  active={index === active}
                  testid={testid}
                  onReach={() => {
                    setActive(index)
                  }}
                  onPick={() => {
                    pick(option)
                  }}
                />
              </Fragment>
            ))}
            {!found.length && <li className="none">{translate('select.none')}</li>}
          </ul>
          {multiple && value.length > 0 && (
            <button
              ref={clear}
              type="button"
              className="clear"
              onClick={() => {
                onPick([])
                close()
                toButton()
              }}
            >
              <Icon name="undo" />
              {translate('select.clear')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
