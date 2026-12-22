// A menu with icons, logos, counts and a search field once the list is long. One value or many; also a plain
// action menu when `value` is empty.
import { useCallback, useEffect, useId, useState, type KeyboardEvent } from 'react'
import { useWords } from '@/lib/words'
import { Icon } from '@/components/ui/icon'
import { useDismiss } from '@/lib/dom'

export interface Option {
  value: string
  label: string
  icon?: string
  image?: string
  count?: number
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
}
const SEARCH_FROM = 9

export const Mark = ({ option }: { option: Option }) => {
  const [broken, setBroken] = useState(false)
  if (option.image && !broken)
    return (
      <img
        className="logo"
        src={option.image}
        alt=""
        width="18"
        height="18"
        onError={() => {
          setBroken(true)
        }}
      />
    )
  return option.icon || broken ? <Icon name={option.icon ?? 'cube'} /> : null
}

export function Select({ label, icon, options, value, onPick, testid, multiple = false, text }: Props) {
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
  const found = options.filter(option => option.label.toLowerCase().includes(query.trim().toLowerCase()))
  const chosen = options.filter(option => value.includes(option.value))
  const first = chosen[0]

  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active, id])

  const pick = (option: Option | undefined) => {
    if (!option) return
    if (multiple) {
      onPick(value.includes(option.value) ? value.filter(one => one !== option.value) : [...value, option.value])
      return
    }
    onPick([option.value])
    close()
    box.current?.querySelector('button')?.focus()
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
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step) {
      event.preventDefault()
      event.stopPropagation()
      if (open) setActive((active + step + found.length) % Math.max(1, found.length))
      else start()
      return
    }
    if (!open) return
    if (event.key === 'Tab') {
      close()
      return
    }
    if (event.key !== 'Enter' && (event.key !== ' ' || options.length >= SEARCH_FROM)) return
    event.preventDefault()
    pick(found[active])
  }
  const says =
    text ?? (chosen.length > 1 ? `${label} · ${digits(chosen.length)}` : multiple ? (first?.label ?? label) : (first?.label ?? label))
  return (
    <div className="select" ref={box} onKeyDown={keys}>
      <button
        type="button"
        className={`btn plain ${multiple && chosen.length ? 'set' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={text ? label : `${label}: ${says}`}
        data-testid={testid}
        onClick={() => {
          if (open) close()
          else start()
        }}
        {...(open && options.length < SEARCH_FROM ? { 'aria-activedescendant': `${id}-${active}`, 'aria-controls': id } : {})}
      >
        {first && !multiple && !text && (first.icon || first.image) ? <Mark option={first} /> : <Icon name={icon} />}
        <span>{says}</span>
        <Icon name="chevron" className="caret" />
      </button>
      {open && (
        <div className="menu-box">
          {options.length >= SEARCH_FROM && (
            <label className="field">
              <Icon name="search" />
              <input
                autoFocus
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
              <li
                key={option.value}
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
                {option.count !== undefined && <small>{digits(option.count)}</small>}
                {value.includes(option.value) && <Icon name="s-pass" className="picked" />}
              </li>
            ))}
            {!found.length && <li className="none">{t('select.none')}</li>}
          </ul>
          {multiple && chosen.length > 0 && (
            <button
              type="button"
              className="clear"
              onClick={() => {
                onPick([])
                close()
              }}
            >
              {t('select.clear')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
