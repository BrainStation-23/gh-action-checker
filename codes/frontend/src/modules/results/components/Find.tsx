// The search over the table of results, with the first matches under the field.
import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import type { Learner, Module } from '@/lib/dto'
import { showRow, standOver } from '@/lib/over'
import { useWords } from '@/lib/words'
import { matches, type View } from '@/modules/results/lib/state'

const SUGGEST = 6

function Marked({ text, find }: { text: string; find: string }) {
  const words = find
    .split(/\s+/)
    .filter(Boolean)
    .map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!words.length) return text
  return text.split(new RegExp(`(${words.join('|')})`, 'ig')).map((part, index) => (index % 2 ? <mark key={index}>{part}</mark> : part))
}

/* As the trainer types: the table narrows, and the first matches show under the field with their marks. While people are
   hidden neither knows a name. */
export function Find({ module, view, onOpen }: { module: Module; view: View; onOpen: (id: string) => void }) {
  const words = useWords()
  const { translate, num } = words
  const [text, setText] = useState(view.find)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const id = useId()
  useEffect(() => {
    setText(now => (view.find === now.trim() ? now : view.find))
  }, [view.find])
  useEffect(() => {
    if (active >= 0) showRow(document.getElementById(`${id}-${active}`))
  }, [active, id])
  const isBlurred = view.hidden.includes('person')
  const found =
    text.trim() && !isBlurred
      ? module.learners.filter(learner => matches(module, learner, { ...view, find: text }, words)).slice(0, SUGGEST)
      : []
  const close = () => {
    setOpen(false)
    setActive(-1)
  }
  const pick = (learner: Learner | undefined) => {
    if (learner) {
      close()
      onOpen(learner.id)
    }
  }
  const keys = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step && found.length) {
      event.preventDefault()
      setOpen(true)
      const from = active < 0 && step < 0 ? 0 : active
      setActive((from + step + found.length) % found.length)
      return
    }
    if (event.key === 'Enter' && active >= 0) {
      event.preventDefault()
      pick(found[active])
      return
    }
    if (event.key === 'Escape' && open) {
      event.stopPropagation()
      close()
    }
  }
  const asks = translate(isBlurred ? 'find.hidden' : 'find')
  const shown = open && found.length > 0
  return (
    <div className="find" onBlur={close}>
      <label className="field">
        <Icon name="search" />
        <input
          type="search"
          data-find
          data-testid="results-search"
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-expanded={shown}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
          aria-label={asks}
          placeholder={asks}
          value={text}
          onFocus={() => {
            setOpen(true)
          }}
          onKeyDown={keys}
          onChange={event => {
            setText(event.target.value)
            setOpen(true)
            setActive(-1)
            view.set({ q: event.target.value.trim() })
          }}
        />
        <kbd aria-hidden="true">/</kbd>
      </label>
      {shown && (
        <ul ref={standOver} className="menu-box suggest" role="listbox" id={id} aria-label={translate('find.matches')}>
          {found.map((learner, index) => (
            <li
              key={learner.id}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              data-active={index === active || undefined}
              data-testid={`results-suggest-${learner.id}`}
              onPointerMove={() => {
                if (active !== index) setActive(index)
              }}
              onPointerDown={event => {
                event.preventDefault()
              }}
              onClick={() => {
                pick(learner)
              }}
            >
              <Avatar name={learner.name} repo={learner.repo} size="sm" />
              <span>
                <b data-whole="">
                  <Marked text={learner.name} find={text} />
                </b>
                <small>{learner.repo}</small>
              </span>
              <em>{num(learner.percent)}%</em>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
