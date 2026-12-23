// The button and the keys that open search. The panel itself is fetched when it is first wanted.
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Catch } from '@/components/ui/safe'
import { TroubleNote, type TroubleProps } from '@/components/ui/trouble'
import { ask } from '@/lib/api'
import { FINDER_KEYS, onFinder } from '@/lib/finder'
import { late } from '@/lib/late'
import { whenQuiet } from '@/lib/quiet'
import { useWords } from '@/lib/words'
import type { Action } from '@/modules/search/lib/entries'

const { Part: Search, load } = late(() => import('@/modules/search/components/Search'))
const fetchCode = () => {
  load().catch(() => undefined)
}
const isTyping = (event: KeyboardEvent) =>
  event.target instanceof Element && Boolean(event.target.closest('input, select, textarea, [contenteditable]'))

/** ⌘K or Ctrl+K anywhere; "/" goes to the page's own field, and here when the page has none. */
function useKeys(toggle: () => void, warmUp: () => void) {
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Meta' || event.key === 'Control') warmUp()
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.code === 'KeyK') {
        event.preventDefault()
        toggle()
        return
      }
      if (event.key !== '/' || isTyping(event)) return
      event.preventDefault()
      const field = document.querySelector<HTMLInputElement>('main [data-find]')
      if (field) field.focus()
      else toggle()
    }
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
    }
  }, [toggle, warmUp])
}

const openUp = (node: HTMLDialogElement | null) => {
  if (node && !node.open) node.showModal()
}
/** The panel broke, or its code did not come: said where it would be. */
function NoSearch({ onClose, ...trouble }: TroubleProps & { onClose: () => void }) {
  const { translate } = useWords()
  return (
    <dialog ref={openUp} className="trouble-box glass" aria-label={translate('seek.open')} onClose={onClose}>
      <TroubleNote {...trouble} subject={translate('seek.open')} />
      <Button look="quiet" icon="close" aria-label={translate('close')} data-testid="search-trouble-close" onClick={onClose} />
    </dialog>
  )
}

export function Finder({ onAct }: { onAct: (action: Action, from: Element | null) => void }) {
  const { translate, lang } = useWords()
  const [state, setState] = useState<'unused' | 'open' | 'shut'>('unused')
  const button = useRef<HTMLButtonElement>(null)
  const toggle = useCallback(() => {
    setState(now => (now === 'open' ? 'shut' : 'open'))
  }, [])
  const close = useCallback(() => {
    setState('shut')
  }, [])
  /* code and answer are here before the click, so the panel opens with its list in it */
  const warmUp = useCallback(() => {
    fetchCode()
    ask('search', lang).catch(() => undefined)
  }, [lang])
  useKeys(toggle, warmUp)
  useEffect(() => whenQuiet(fetchCode), [])
  useEffect(() => onFinder(toggle, warmUp), [toggle, warmUp])
  return (
    <>
      <button
        ref={button}
        type="button"
        className="btn quiet find-all"
        aria-label={translate('seek.open')}
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
        data-tip={translate('seek.open')}
        data-testid="nav-search"
        onPointerEnter={warmUp}
        onFocus={warmUp}
        onClick={toggle}
      >
        <Icon name="search" />
        <kbd aria-hidden="true">{FINDER_KEYS}</kbd>
      </button>
      {state !== 'unused' && (
        <Suspense fallback={null}>
          <Catch name="search" show={trouble => state === 'open' && <NoSearch {...trouble} onClose={close} />}>
            <Search
              open={state === 'open'}
              onClose={close}
              onAct={action => {
                onAct(action, button.current)
              }}
            />
          </Catch>
        </Suspense>
      )}
    </>
  )
}
