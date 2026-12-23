// A menu with icons, logos, counts and a search field once the list is long. One value or many; also a plain
// action menu when `value` is empty.
import { Fragment, useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useWords } from '@/lib/words'
import { Avatar, type Face } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { useDismiss } from '@/lib/dom'
import { showRow, standOver } from '@/lib/over'

export interface Option {
  value: string
  label: string
  icon?: string
  /** the class that gives the icon the colour of what it stands for */
  tone?: string
  /** a person's picture in place of the icon */
  face?: Face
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
const LOOKS = { field: 'btn plain', arrow: 'trail-arrow', here: 'trail-here' } as const

const Mark = ({ option }: { option: Option }) => {
  if (option.face) return <Avatar {...option.face} size="sm" />
  return option.icon ? <Icon name={option.icon} {...(option.tone && { className: `st ${option.tone}` })} /> : null
}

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
  const { t, digits } = useWords()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const id = useId()
  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
  }, [])
  const box = useDismiss<HTMLDivElement>(open, close)
  const searches = options.length >= searchFrom
  const found = options.filter(option => option.label.toLowerCase().includes(query.trim().toLowerCase()))
  const chosen = options.filter(option => value.includes(option.value))
  const first = chosen[0]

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
  const says = text ?? (chosen.length > 1 ? `${label} · ${digits(chosen.length)}` : (first?.label ?? label))
  const marked = chosen.length === 1 && (look === 'here' || !text) && (first?.icon || first?.face) ? first : undefined
  return (
    <div className="select" ref={box} onKeyDown={keys}>
      <button
        type="button"
        className={`${LOOKS[look]} ${multiple && chosen.length && !text ? 'set' : ''}`}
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
        {look !== 'arrow' && (marked ? <Mark option={marked} /> : <Icon name={icon} />)}
        {look !== 'arrow' && <span>{(text ?? chosen.length > 1) ? <Rolling text={says} /> : says}</span>}
        <Icon name="chevron" className="caret" />
      </button>
      {open && (
        <div ref={standOver} className={options.some(option => option.face) ? 'menu-box faces' : 'menu-box'}>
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
                aria-label={t('select.search')}
                placeholder={t('select.search')}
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
                <li
                  id={`${id}-${index}`}
                  role="option"
                  aria-selected={value.includes(option.value)}
                  data-active={index === active || undefined}
                  data-testid={`${testid}-${option.value}`}
                  onPointerMove={() => {
                    if (active !== index) setActive(index)
                  }}
                  onPointerDown={event => {
                    event.preventDefault()
                  }}
                  onClick={() => {
                    pick(option)
                  }}
                >
                  <Mark option={option} />
                  <span>{option.label}</span>
                  {option.count !== undefined && (
                    <small>
                      <Rolling text={digits(option.count)} />
                    </small>
                  )}
                  {value.includes(option.value) && <Icon name="s-pass" className="picked" />}
                </li>
              </Fragment>
            ))}
            {!found.length && <li className="none">{t('select.none')}</li>}
          </ul>
          {multiple && chosen.length > 0 && (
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
              {t('select.clear')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
