// The door of the trainer's part on a server: it asks for the key, or says how to give the site one.
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { PageSign } from '@/components/ui/page-head'
import { useWords } from '@/lib/words'
import { tryKey, type Tried } from '@/modules/trainer/lib/door'

const WHY: Readonly<Record<Tried, string>> = { in: '', wrong: 'tr.key.wrong', often: 'tr.key.often', silent: 'tr.key.silent' }

export function AskKey() {
  const { translate } = useWords()
  const [key, setKey] = useState('')
  const [tried, setTried] = useState<Tried | 'busy'>('in')
  const id = useId()
  const why = tried === 'busy' ? '' : WHY[tried]
  const open = async () => {
    setTried('busy')
    setTried(await tryKey(key))
  }
  return (
    <section className="stage asks" aria-labelledby={`${id}-title`}>
      <PageSign icon="key" />
      <h1 id={`${id}-title`}>{translate('tr.key')}</h1>
      <p>{translate('tr.key.text')}</p>
      <form
        onSubmit={event => {
          event.preventDefault()
          if (key.trim() && tried !== 'busy') void open()
        }}
      >
        <label className="field" htmlFor={`${id}-key`}>
          <Icon name="key" />
          <input
            id={`${id}-key`}
            type="password"
            autoComplete="off"
            placeholder={translate('tr.key.field')}
            aria-label={translate('tr.key.field')}
            aria-invalid={why !== ''}
            aria-describedby={why ? `${id}-why` : undefined}
            data-testid="trainer-key"
            value={key}
            onChange={event => {
              setKey(event.target.value)
              setTried('in')
            }}
          />
        </label>
        <Button type="submit" look="solid" icon="next" disabled={!key.trim() || tried === 'busy'} data-testid="trainer-open">
          {translate('tr.key.go')}
        </Button>
      </form>
      {why && (
        <p className="asks-why" id={`${id}-why`} role="alert">
          <Icon name="s-missing" />
          <b>{translate(why)}</b>
        </p>
      )}
    </section>
  )
}

export function Closed() {
  const { translate } = useWords()
  return (
    <Empty icon="f-lock" title={translate('tr.off')}>
      <p>{translate('tr.off.text')}</p>
    </Empty>
  )
}
