// What stands where a card or a page could not be shown: the sign of what happened, what to do, and asking again for what
// failed. Its words are built in, because the server that has the others may be the one that failed.
import { useCallback, useEffect, useState, useTransition, type ReactNode } from 'react'
import { outageWords } from '@/app/outage'
import { Button, CopyButton } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { refresh, useRound } from '@/lib/api'
import { kindOf, Trouble, TROUBLE_HUE, TROUBLE_ICON } from '@/lib/trouble'

interface NoticeProps {
  kind: Trouble['kind']
  /** the kind's own sign when left out */
  icon?: string
  title: string
  why?: ReactNode
  busy?: boolean
  /** what to do about it */
  children?: ReactNode
}
/** The sign of what happened and what it means. */
export const Notice = ({ kind, icon = TROUBLE_ICON[kind], title, why, busy = false, children }: NoticeProps) => (
  <div className="trouble" data-kind={kind} style={{ '--b': TROUBLE_HUE[kind] }} aria-busy={busy}>
    <span className="trouble-sign" aria-hidden="true">
      <svg viewBox="0 0 88 88">
        <circle cx="44" cy="44" r="41" pathLength="100" />
      </svg>
      <Icon name={icon} />
    </span>
    <div className="trouble-says">
      <b>{title}</b>
      {why && <p>{why}</p>}
    </div>
    {children}
  </div>
)

/** Asking again is seen at least this long, so a quick no does not look like nothing. */
export const SEEN_MS = 600
/** Asks again; while it does it says so and takes no second press. */
export function Again({ busy, testid, label, onAgain }: { busy: boolean; testid: string; label?: string; onAgain: () => void }) {
  const { t } = outageWords()
  return (
    <Button
      icon="sync"
      className={busy ? 'turning' : ''}
      aria-disabled={busy}
      data-testid={testid}
      onClick={() => {
        if (!busy) onAgain()
      }}
    >
      {busy ? t('trouble.trying') : (label ?? t('trouble.again'))}
    </Button>
  )
}
const rest = () =>
  new Promise(done => {
    window.setTimeout(done, SEEN_MS)
  })

export interface TroubleProps {
  error: unknown
  /** what could not be shown, where nothing beside it says so */
  of?: string
  /** how often a reader has asked again in vain */
  tries: number
  /** shows what is there now */
  onShow: (byHand: boolean) => void
}

/** Asks again when told to, and shows what other cards got when they asked. */
function useAgain({ error, onShow }: TroubleProps) {
  const [trying, start] = useTransition()
  const round = useRound()
  const [first] = useState(round)
  useEffect(() => {
    if (round !== first) onShow(false)
  }, [round, first, onShow])
  const again = useCallback(() => {
    start(async () => {
      await Promise.all([error instanceof Trouble ? error.again() : refresh(), rest()])
      start(() => {
        onShow(true)
      })
    })
  }, [error, onShow])
  return { trying, again }
}

function Still({ tries }: { tries: number }) {
  const { t, pair } = outageWords()
  const [now] = useState(() => new Date())
  if (!tries) return null
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(pair).join(':')
  return <small role="status">{t('trouble.still', { time })}</small>
}

const Two = ({ first, then }: { first: string; then: string }) => (
  <>
    {first}
    <br />
    {then}
  </>
)

export function TroubleNote(props: TroubleProps) {
  const { error, of, tries } = props
  const { t } = outageWords()
  const { trying, again } = useAgain(props)
  const kind = kindOf(error)
  const number = error instanceof Trouble ? error.number : ''
  const [what, why] = [t(`trouble.${kind}`), t(`trouble.${kind}.why`)]
  return (
    <Notice kind={kind} title={of ?? what} why={of ? <Two first={what} then={why} /> : why} busy={trying}>
      <div className="trouble-goes">
        <Again busy={trying} testid="trouble-again" onAgain={again} />
        {kind === 'code' && (
          <Button
            look="quiet"
            icon="undo"
            data-testid="trouble-reload"
            onClick={() => {
              location.reload()
            }}
          >
            {t('reload')}
          </Button>
        )}
      </div>
      {number && (
        <p className="trouble-number">
          {t('trouble.number')}{' '}
          <span>
            <code>{number}</code>
            <CopyButton text={number} label={t('trouble.copy')} />
          </span>
        </p>
      )}
      <Still key={tries} tries={tries} />
    </Notice>
  )
}
