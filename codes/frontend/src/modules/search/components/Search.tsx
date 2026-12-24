// Search over the whole app, the way the Mac does it: one glass panel, one field, the keyboard first.
import '@/styles/search.css'
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Bone, Ink, Say, times, uneven } from '@/components/ui/bones'
import { Icon } from '@/components/ui/icon'
import { Safe } from '@/components/ui/safe'
import { searchable, useHiddenKinds } from '@/lib/veil'
import { useWords } from '@/lib/words'
import { Found, type Keys } from '@/modules/search/components/Found'
import type { Action } from '@/modules/search/lib/entries'

const Waiting = () => (
  <div className="finder-list bones" aria-busy="true" inert>
    <div role="group">
      <Say as="p" size={8} />
      {times(6, index => (
        <div key={index} role="option" aria-selected="false">
          <Bone className="well" />
          <span className="found">
            <Say as="b" size={uneven(index, 6, 22)} />
            <Say as="small" size={uneven(index, 24, 52)} />
          </span>
        </div>
      ))}
    </div>
    <Ink />
  </div>
)

interface SearchProps {
  open: boolean
  onClose: () => void
  onAct: (action: Action) => void
}
export default function Search({ open, onClose, onAct }: SearchProps) {
  const { translate } = useWords()
  const hidden = useHiddenKinds()
  const isBlurred = hidden.includes('person')
  const asks = translate(isBlurred ? 'seek.field.hidden' : 'seek.field')
  const [query, setQuery] = useState('')
  /* what was typed before it was hidden does not come back with the panel */
  if (query && !open && !searchable(query, hidden)) setQuery('')
  const [active, setActive] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const keys = useRef<Keys>(null)
  const id = useId()

  useEffect(() => {
    const node = dialog.current
    document.documentElement.classList.toggle('finding', open)
    if (!open) {
      node?.close()
      return
    }
    if (!node?.open) node?.showModal()
    field.current?.select()
    return () => {
      document.documentElement.classList.remove('finding')
    }
  }, [open])

  const focusField = useCallback(() => {
    field.current?.focus()
  }, [])
  const press = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return
    const moves: Readonly<Record<string, () => void>> = {
      ArrowDown: () => keys.current?.move(1),
      ArrowUp: () => keys.current?.move(-1),
      Enter: () => keys.current?.pick(),
    }
    /* a button that has the focus is pressed by its own Enter */
    if (event.key === 'Enter' && event.target instanceof HTMLButtonElement) return
    if (event.key === 'Delete' && event.target === field.current && !query) {
      if (keys.current?.forget()) event.preventDefault()
      return
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    move()
  }
  return (
    <dialog
      ref={dialog}
      className="finder glass"
      aria-label={translate('seek.open')}
      data-testid="search-dialog"
      onClose={onClose}
      onKeyDown={press}
      onPointerDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <i className="rim" aria-hidden="true" />
      <div className="finder-in">
        <label className="finder-field">
          <Icon name="search" />
          <input
            ref={field}
            type="search"
            role="combobox"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder={asks}
            aria-label={asks}
            aria-expanded="true"
            aria-controls={id}
            aria-activedescendant={active || undefined}
            data-testid="search-field"
            value={query}
            onChange={event => {
              setQuery(event.target.value)
            }}
          />
          <button type="button" aria-label={translate('close')} data-testid="search-close" onClick={onClose}>
            <kbd>esc</kbd>
            <Icon name="close" />
          </button>
        </label>
        <Safe id="found" icon="search" title={translate('seek.open')} look="bare" shape={<Waiting />}>
          <Found
            query={query}
            id={id}
            keys={keys}
            onActive={setActive}
            onAct={onAct}
            onClose={onClose}
            onGone={focusField}
            onQuery={next => {
              setQuery(next)
              field.current?.focus()
            }}
          />
        </Safe>
        <p className="finder-foot" data-hidden={isBlurred || undefined}>
          <span aria-hidden="true">
            <kbd>↑</kbd>
            <kbd>↓</kbd>
            {translate('seek.move')}
          </span>
          <span aria-hidden="true">
            <kbd>↵</kbd>
            {translate('seek.go')}
          </span>
          {isBlurred && (
            <span className="left-out">
              <Icon name="eye-off" />
              {translate('seek.hidden')}
            </span>
          )}
        </p>
      </div>
    </dialog>
  )
}
