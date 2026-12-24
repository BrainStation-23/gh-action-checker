// Covers the site while its server is down: what is wrong, when it is asked again, and how to start it. It opens the site
// by itself when the server answers. Its words are built in, because the server that has the others is the one that is gone.
import '@/styles/outage.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, CopyButton } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { PART_ICON } from '@/lib/enums'
import { useNow } from '@/lib/clock'
import type { HealthCheck } from '@/lib/dto'
import { LANGUAGES } from '@/lib/enums.generated'
import { FALLBACK, pageLang } from '@/lib/lang'
import { askHealth, useOutage, type Outage } from '@/lib/outage'
import type en from '@words/outage.en.json'
import { measured } from '@/lib/measured'

type Word = keyof typeof en
type Texts = Readonly<Record<Word, string>>
const FILES = import.meta.glob<Texts>('@words/outage.*.json', { eager: true, import: 'default' })
const BY_LANG = new Map(Object.entries(FILES).map(([file, texts]) => [file.split('.').at(-2), texts]))
const FIRST = BY_LANG.get(FALLBACK)
const textOf = (lang: string, key: Word): string => BY_LANG.get(lang)?.[key] ?? FIRST?.[key] ?? key

export function outageWords() {
  const lang = pageLang()
  const { locale } = LANGUAGES[lang]
  return {
    translate: (key: Word, values: Readonly<Record<string, string>> = {}) =>
      textOf(lang, key).replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole),
    count: (value: number) => new Intl.NumberFormat(locale, { useGrouping: false }).format(value),
    pair: (value: number) => new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 }).format(value),
    list: (items: string[]) => new Intl.ListFormat(locale).format(items),
  }
}

const FIRST_MS = 3000
const LONGEST_MS = 30_000
const COMMANDS = [
  ['start.api', 'make api'],
  ['start.up', 'make up'],
] as const

type State = 'up' | 'down' | 'asking' | 'unknown'
const STATE_ICON: Readonly<Record<State, string>> = { up: 's-pass', down: 's-fail', asking: 'sync', unknown: 's-na' }

const isWord = (key: string): key is Word => FIRST !== undefined && key in FIRST
/** A part may say in words of its own how it is. */
const stateWord = (part: string, state: State): Word => {
  const own = `${part}.${state}`
  return isWord(own) ? own : state
}

interface RowProps {
  icon: string
  label: string
  state: State
  part?: string
  /** says nothing more while all is well */
  quiet?: boolean
}
function Row({ icon, label, state, part = '', quiet = false }: RowProps) {
  const { translate } = outageWords()
  return (
    <li data-state={state}>
      <span className="well">
        <Icon name={icon} />
      </span>
      <p>
        {label}
        <small className={quiet && state === 'up' ? 'sr' : undefined}>{translate(stateWord(part, state))}</small>
      </p>
      <Icon name={STATE_ICON[state]} className="state" />
    </li>
  )
}

/** Asks again after a wait that doubles, and at once when told to. */
function useAsking(first: Outage) {
  const [health, setHealth] = useState(first.health)
  const [asking, setAsking] = useState(false)
  const [tries, setTries] = useState(1)
  const [wait, setWait] = useState(FIRST_MS)
  const busy = useRef(false)
  const ask = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    setAsking(true)
    const now = await askHealth()
    if (now.ok) {
      location.reload()
      return
    }
    busy.current = false
    setAsking(false)
    setHealth(now)
    setTries(count => count + 1)
    setWait(last => Math.min(last * 2, LONGEST_MS))
  }, [])
  useEffect(() => {
    if (asking) return
    const timer = window.setTimeout(() => {
      void ask()
    }, wait)
    return () => {
      window.clearTimeout(timer)
    }
  }, [ask, asking, tries, wait])
  useEffect(() => {
    const back = () => {
      void ask()
    }
    window.addEventListener('online', back)
    return () => {
      window.removeEventListener('online', back)
    }
  }, [ask])
  return { health, asking, tries, wait, ask }
}

function Countdown({ total }: { total: number }) {
  const { count } = outageWords()
  const [until] = useState(() => Date.now() + total)
  const left = Math.max(0, Math.ceil((until - useNow()) / 1000))
  return (
    <span className="countdown" aria-hidden="true">
      <svg viewBox="0 0 52 52">
        <circle cx="26" cy="26" r="23" />
        <circle className="left" cx="26" cy="26" r="23" pathLength="100" {...measured({ total: total / 1000 })} />
      </svg>
      <b className="figure">{count(left)}</b>
    </span>
  )
}

function Lasted({ since }: { since: number }) {
  const { count, pair } = outageWords()
  const seconds = Math.max(0, Math.floor((useNow() - since) / 1000))
  return `${count(Math.floor(seconds / 60))}:${pair(seconds % 60)}`
}

/** Behind a silent server: only what no page can do without. */
const UNKNOWN: readonly HealthCheck[] = (['pages', 'files'] as const).map(part => ({ part, needed: true, up: false, ms: 0, said: '' }))

/** The way from this page to the results, and under it what the pages can do without for a while. */
function Parts({ health, asking, host }: { health: Outage['health']; asking: boolean; host: string }) {
  const { translate } = outageWords()
  const stateOf = (up: boolean): State => {
    if (up) return 'up'
    return asking ? 'asking' : 'down'
  }
  const checks = health.answered ? health.checks : UNKNOWN
  const others = checks.filter(check => !check.needed)
  const rowOf = ({ part, needed, up }: HealthCheck) => (
    <Row
      key={part}
      part={part}
      icon={PART_ICON[part]}
      label={translate(part)}
      state={health.answered ? stateOf(up) : 'unknown'}
      quiet={!needed}
    />
  )
  return (
    <>
      <ul className="parts" aria-label={translate('path')}>
        <Row icon="eye" label={translate('page')} state="up" />
        <Row icon="repeat" label={translate('net')} state={stateOf(!health.offline)} />
        <Row icon="cube" label={translate('host', { host })} state={health.offline ? 'unknown' : stateOf(health.answered)} />
        {checks.filter(check => check.needed).map(rowOf)}
      </ul>
      {others.length > 0 && (
        <section className="others">
          <h2>
            <Icon name="layers" />
            {translate('others')}
          </h2>
          <ul className="parts">{others.map(rowOf)}</ul>
        </section>
      )}
    </>
  )
}

interface Said {
  title: string
  why: string
  by: string
  icon: string
}
function saidOf(health: Outage['health'], host: string): Said {
  const { translate, list } = outageWords()
  if (health.offline) return { title: translate('offline'), why: translate('offline.why'), by: translate('by.net'), icon: 'close' }
  if (!health.answered)
    return { title: translate('server'), why: translate('server.why', { host }), by: translate('by.none'), icon: 'server' }
  const lost = health.checks.filter(check => check.needed && !check.up).map(check => translate(check.part))
  return { title: translate('part', { parts: list(lost) }), why: translate('part.why'), by: translate('by.server'), icon: 's-missing' }
}

/** What to send to whoever keeps the server running. */
const detailsOf = (said: Said, outage: Outage, health: Outage['health']) =>
  [
    said.title,
    new Date(outage.since).toISOString(),
    location.href,
    ...health.checks.map(({ part, up, ms, said }) => `${part}: ${[up ? 'up' : 'down', said, `${ms} ms`].filter(Boolean).join(', ')}`),
  ].join('\n')

function Card({ outage }: { outage: Outage }) {
  const { translate, count } = outageWords()
  const { health, asking, tries, wait, ask } = useAsking(outage)
  const { host } = location
  const said = saidOf(health, host)
  return (
    <main className="outage-card" aria-labelledby="outage-title">
      <span className="sign">
        <Icon name={said.icon} />
      </span>
      <h1 id="outage-title">{said.title}</h1>
      <p className="why-text">{said.why}</p>
      <p className="by">
        <Icon name="terminal" />
        {said.by}
      </p>
      <Parts health={health} asking={asking} host={host} />
      <div className="turn">
        {asking ? (
          <span className="countdown busy">
            <Icon name="sync" />
          </span>
        ) : (
          <Countdown key={tries} total={wait} />
        )}
        <dl>
          <div>
            <dt>
              <Icon name="clock" />
              {translate('lasted')}
            </dt>
            <dd className="figure">
              <Lasted since={outage.since} />
            </dd>
          </div>
          <div>
            <dt>
              <Icon name="repeat" />
              {translate('tries')}
            </dt>
            <dd className="figure">{count(tries)}</dd>
          </div>
        </dl>
        <Button
          look="solid"
          icon="sync"
          disabled={asking}
          data-testid="outage-again"
          onClick={() => {
            void ask()
          }}
        >
          {translate(asking ? 'checking' : 'again')}
        </Button>
      </div>
      {!health.answered && !health.offline && (
        <section className="start">
          <h2>
            <Icon name="terminal" />
            {translate('start')}
          </h2>
          <ul>
            {COMMANDS.map(([label, command]) => (
              <li key={command}>
                <small>{translate(label)}</small>
                <code>{command}</code>
                <CopyButton text={command} label={translate('copy')} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="end">
        <p className="opens">{translate('opens')}</p>
        <CopyButton text={detailsOf(said, outage, health)} label={translate('details')} />
      </div>
    </main>
  )
}

export function OutagePage() {
  const outage = useOutage()
  useEffect(() => {
    if (!outage) return
    document.title = outageWords().translate('title')
    document.getElementById('site')?.setAttribute('inert', '')
  }, [outage])
  if (!outage) return null
  return (
    <div className="outage" role="alert">
      <Card outage={outage} />
    </div>
  )
}
