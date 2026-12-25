// The question whose page this is. It answers with one person or with nobody: it never shows who else there is.
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { PageSign } from '@/components/ui/page-head'
import type { Module } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { keepMine, mineIn } from '@/modules/me/lib/mine'

export function Who({ modules }: { modules: readonly Module[] }) {
  const { translate } = useWords()
  const [text, setText] = useState('')
  const [missed, setMissed] = useState(false)
  const id = useId()
  const find = () => {
    const mine = mineIn(modules, text)
    setMissed(!mine)
    if (mine) keepMine(mine.id)
  }
  return (
    <section className="stage asks" aria-labelledby={`${id}-title`}>
      <PageSign icon="user" />
      <h1 id={`${id}-title`}>{translate('me.who')}</h1>
      <p>{translate('me.who.text')}</p>
      <form
        onSubmit={event => {
          event.preventDefault()
          if (text.trim()) find()
        }}
      >
        <label className="field" htmlFor={`${id}-text`}>
          <Icon name="link" />
          <input
            id={`${id}-text`}
            type="text"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={300}
            placeholder={translate('me.field')}
            aria-label={translate('me.field')}
            aria-invalid={missed}
            aria-describedby={missed ? `${id}-missed` : undefined}
            data-testid="me-field"
            value={text}
            onChange={event => {
              setText(event.target.value)
              setMissed(false)
            }}
          />
        </label>
        <Button type="submit" look="solid" icon="next" disabled={!text.trim()} data-testid="me-find">
          {translate('me.find')}
        </Button>
      </form>
      {missed && (
        <p className="asks-why" id={`${id}-missed`} role="alert">
          <Icon name="s-missing" />
          <span>
            <b>{translate('me.none')}</b> {translate('me.none.text')}
          </span>
        </p>
      )}
    </section>
  )
}
