// How fresh the page is: a ring that runs down to the next look, how often to look, and the two ways to ask for more at once.
import { useCallback, useState } from 'react'
import { useSync } from '@/app/sync'
import { Icon } from '@/components/ui/icon'
import { say } from '@/components/ui/toast'
import { useNow } from '@/lib/clock'
import { useDismiss } from '@/lib/dom'
import { standOver } from '@/lib/over'
import { lookNow, setEvery, useTurn, type Turn } from '@/lib/pace'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'

const OFF = 0
const [ACCEPTED, TOO_SOON] = [202, 429]
/** the server needs a moment to read before there is anything newer to show */
const READING_MS = 4000

/** What is left until the next look, in whole seconds: the ring and the words beside it step together. */
const useLeft = (turn: Turn) => Math.max(0, Math.ceil((turn.until - useNow()) / 1000))

function Ring({ turn }: { turn: Turn }) {
  const left = useLeft(turn)
  if (!turn.every) return <Icon name="pause" />
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="8" pathLength="1" />
      <circle cx="10" cy="10" r="8" pathLength="1" className="left" strokeDashoffset={1 - Math.min(1, left / turn.every)} />
    </svg>
  )
}

function Left({ turn }: { turn: Turn }) {
  const { span } = useWords()
  return <span className="live-left">{span(useLeft(turn))}</span>
}

function useAskServer() {
  const { t, span } = useWords()
  const [asking, setAsking] = useState(false)
  const ask = async () => {
    setAsking(true)
    const answer = await fetch('/api/refresh', { method: 'POST', headers: { 'X-Checker-Sync': '1' } }).catch(() => null)
    if (answer?.status === ACCEPTED) {
      say(t('look.reading'))
      window.setTimeout(() => {
        void lookNow().finally(() => {
          setAsking(false)
        })
      }, READING_MS)
      return
    }
    setAsking(false)
    if (answer?.status === TOO_SOON) {
      void lookNow()
      say(t('look.soon', { wait: span(Number(answer.headers.get('Retry-After') ?? OFF)) }))
      return
    }
    say(t('sync.refused'))
  }
  return { asking, ask }
}

function Pace({ turn }: { turn: Turn }) {
  const { t, span, site } = useWords()
  return (
    <div className="live-pace" role="radiogroup" aria-label={t('look.every')}>
      {[...site.asking.choices, OFF].map(seconds => (
        <button
          key={seconds}
          type="button"
          role="radio"
          aria-checked={seconds === turn.every}
          data-testid={`live-every-${seconds}`}
          onClick={() => {
            setEvery(seconds)
          }}
        >
          {seconds ? span(seconds) : t('look.off')}
        </button>
      ))}
    </div>
  )
}

export function Live() {
  const { t, when, site } = useWords()
  const turn = useTurn()
  const sync = useSync()
  const { asking, ask } = useAskServer()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => {
    setOpen(false)
  }, [])
  const box = useDismiss<HTMLDivElement>(open, close)
  const busy = asking || sync.state === 'busy'
  const running = site.run.startsWith('https://') ? site.run : ''
  return (
    <div className="live-box" ref={box}>
      <button
        type="button"
        className="live-mark"
        data-moving={turn.every > OFF || undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t('look.what')}
        data-testid="nav-live"
        onClick={() => {
          setOpen(!open)
        }}
      >
        {busy ? <Icon name="sync" className="turns" /> : <Ring turn={turn} />}
        <span>{t(turn.every ? 'live' : 'look.paused')}</span>
        {turn.every > OFF && <Left turn={turn} />}
      </button>
      {sync.state === 'busy' && <div className="sync-line" aria-hidden="true" />}
      {open && (
        <div ref={standOver} className="menu-box live-menu" role="dialog" aria-label={t('look.what')}>
          <p className="live-says">
            <b>{t('updated', { when: when(site.updated) })}</b>
            {running && (
              <Link href={running} data-testid="live-run">
                {t('run.open')}
                <Icon name="out" />
              </Link>
            )}
          </p>
          <small>{t('look.every')}</small>
          <Pace turn={turn} />
          <ul>
            <li>
              <button type="button" disabled={busy} data-testid="live-ask" onClick={() => void ask()}>
                <Icon name="branch" />
                <span>
                  {t('look.repos')}
                  <small>{t('look.repos.text')}</small>
                </span>
              </button>
            </li>
            {sync.state !== 'none' && (
              <li>
                <button type="button" disabled={busy} data-testid="nav-sync" onClick={() => void sync.start()}>
                  <Icon name="sync" />
                  <span>
                    {t('look.results')}
                    <small>{t(sync.state === 'busy' ? 'sync.busy' : 'look.results.text')}</small>
                  </span>
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
