// The filters a reader keeps for a page: open one, keep the ones in force under a name, or take one away.
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Popover } from '@/components/ui/popover'
import { say } from '@/components/ui/toast'
import { countIn, keepAs, linkOf, LONGEST, MOST, pageIn, plainQuery, removeKept, useKept, type Kept } from '@/lib/kept'
import { go, useRoute } from '@/lib/router'
import { useWords } from '@/lib/words'

function One({ one, page, isOn, onOpen }: { one: Kept; page: string; isOn: boolean; onOpen: () => void }) {
  const { translate } = useWords()
  const { name, query } = one
  return (
    <li data-active={isOn || undefined}>
      <button type="button" className="kept-open" aria-current={isOn || undefined} data-testid="kept-open" onClick={onOpen}>
        <Icon name={isOn ? 's-pass' : 'filter'} className={isOn ? 'picked' : ''} />
        <span>
          {name}
          <small>{translate('keep.set', { n: countIn(query) })}</small>
        </span>
      </button>
      <button
        type="button"
        className="kept-away"
        aria-label={translate('keep.remove', { name })}
        data-testid="kept-remove"
        onClick={() => {
          const back = removeKept(page, name)
          say({ text: translate('keep.removed', { name }), act: { label: translate('keep.undo'), icon: 'undo', run: back } })
        }}
      >
        <Icon name="close" />
      </button>
    </li>
  )
}

function Keep({ page, query, isFull }: { page: string; query: string; isFull: boolean }) {
  const { translate } = useWords()
  const [name, setName] = useState('')
  const id = useId()
  if (isFull) return <p className="kept-says">{translate('keep.full', { n: MOST })}</p>
  return (
    <form
      className="kept-new"
      onSubmit={event => {
        event.preventDefault()
        if (name.trim() && keepAs(page, name.trim(), query)) setName('')
      }}
    >
      <label className="field" htmlFor={id}>
        <Icon name="star" />
        <input
          id={id}
          type="text"
          autoComplete="off"
          maxLength={LONGEST}
          placeholder={translate('keep.name')}
          aria-label={translate('keep.name')}
          data-testid="kept-name"
          value={name}
          onChange={event => {
            setName(event.target.value)
          }}
        />
      </label>
      <Button type="submit" disabled={!name.trim()} data-testid="kept-save">
        {translate('keep.save')}
      </Button>
    </form>
  )
}

export function KeptFilters() {
  const { translate } = useWords()
  const { path, query } = useRoute()
  const page = pageIn(path)
  const kept = useKept(page)
  if (!page) return null
  const now = plainQuery(query)
  const here = kept.find(one => plainQuery(new URLSearchParams(one.query)) === now)
  const canKeep = !here && countIn(now) > 0
  return (
    <Popover
      label={translate('keep.open')}
      icon="star"
      bare
      testid="kept"
      set={here !== undefined}
      className="kept-box"
      {...(here && { text: here.name })}
    >
      {close => (
        <>
          {kept.length > 0 && (
            <ul>
              {kept.map(one => (
                <One
                  key={one.name}
                  one={one}
                  page={page}
                  isOn={one === here}
                  onOpen={() => {
                    close()
                    go(linkOf(path, one), { keepScroll: true, glide: true })
                  }}
                />
              ))}
            </ul>
          )}
          {!kept.length && !canKeep && (
            <p className="kept-says">
              <b>{translate('keep.none')}</b>
              {translate('keep.none.text')}
            </p>
          )}
          {canKeep && <Keep page={page} query={now} isFull={kept.length >= MOST} />}
          <p className="kept-here">{translate('keep.here')}</p>
        </>
      )}
    </Popover>
  )
}
