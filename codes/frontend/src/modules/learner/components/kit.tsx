// Shared by the learner page's tabs: the visitor's own choices, asking GitHub, and the small pieces they all draw.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { allowance, GithubError, type Branch, type Github, type Trouble } from '@/lib/github'
import { kindOf } from '@/lib/highlight'
import type { Learner } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { Select } from '@/components/ui/select'

export const FIELDS = [
  { key: 'tab', values: ['marks', 'activity', 'code', 'commits'] },
  { key: 'marks', values: ['one', 'all'] },
  { key: 'ref', values: ['checked', 'default'] },
  { key: 'size', values: ['m', 's', 'l'] },
  { key: 'wrap', values: ['off', 'on'] },
  { key: 'numbers', values: ['on', 'off'] },
  { key: 'motion', values: ['full', 'off'] },
] as const
export type Choices = Record<(typeof FIELDS)[number]['key'], string>
/** The first value of each field is its default. */
export const DEFAULTS = Object.fromEntries(FIELDS.map(field => [field.key, field.values[0]])) as Choices
const KEY = 'gac-learner'
const watchers = new Set<() => void>()
let mine: Partial<Choices> = {}
try {
  mine = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Choices>
} catch {
  /* the defaults */
}
export function choose(next: Partial<Choices>): void {
  mine = Object.fromEntries(Object.entries(next).filter(([key, value]) => DEFAULTS[key as keyof Choices] !== value))
  try {
    localStorage.setItem(KEY, JSON.stringify(mine))
  } catch {
    /* private mode: this page only */
  }
  for (const tell of watchers) tell()
}
export function useChoices(): { all: Choices; own: Partial<Choices> } {
  const own = useSyncExternalStore(
    tell => {
      watchers.add(tell)
      return () => watchers.delete(tell)
    },
    () => mine,
  )
  return useMemo(() => ({ own, all: { ...DEFAULTS, ...own } }), [own])
}

/** What a tab needs: the learner, GitHub, the address as values, and links made from new ones. */
export interface TabProps {
  learner: Learner
  github: Github
  at: (name: string) => string
  href: (changes: Record<string, string>) => string
  go: (changes: Record<string, string>, replace?: boolean) => void
}

export interface Asked<Data> {
  data: Data | undefined
  error: Trouble | ''
  resetAt: number
  again: () => void
}
/** Asks when `key` changes; the last answer stays on screen until the next one is here. */
export function useAsked<Data>(key: string, ask: () => Promise<Data>): Asked<Data> {
  const [state, setState] = useState<{ key: string; data?: Data; error: Trouble | ''; resetAt: number }>({ key: '', error: '', resetAt: 0 })
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    let live = true
    ask().then(
      data => {
        if (live) setState({ key, data, error: '', resetAt: 0 })
      },
      (error: unknown) => {
        if (live)
          setState({
            key,
            error: error instanceof GithubError ? error.kind : 'failed',
            resetAt: error instanceof GithubError ? error.resetAt : 0,
          })
      },
    )
    return () => {
      live = false
    }
    // `ask` is a new function on every render; `key` says what it asks for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, turn])
  const again = useCallback(() => {
    setState({ key: '', error: '', resetAt: 0 })
    setTurn(now => now + 1)
  }, [])
  return { data: state.data, error: state.error, resetAt: state.resetAt, again }
}

export function Wait({ rows = 8, lines = false }: { rows?: number; lines?: boolean }) {
  const { t } = useWords()
  return (
    <div className={`wait ${lines ? 'lines' : ''}`} role="status" aria-label={t('gh.loading')}>
      {Array.from({ length: rows }, (_, at) => (
        <span key={at} className="bone" style={{ width: `${(lines ? 24 : 62) + ((at * 23) % (lines ? 57 : 34))}%` }} />
      ))}
    </div>
  )
}
export function Refused({ asked, repo }: { asked: Asked<unknown>; repo: string }) {
  const { t, digits, lang } = useWords()
  const time = new Date(asked.resetAt).toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-GB', { hour: '2-digit', minute: '2-digit' })
  return (
    <Empty icon="s-missing" title={t(`gh.${asked.error || 'failed'}`)}>
      <p>{t(`gh.${asked.error || 'failed'}.text`, { time: digits(time) })}</p>
      <div className="row">
        <Button icon="undo" data-testid="learner-retry" onClick={asked.again}>
          {t('gh.again')}
        </Button>
        <a className="btn plain" href={`https://github.com/${repo}`} target="_blank" rel="noopener noreferrer">
          <span>{t('gh.open')}</span>
          <Icon name="out" />
        </a>
      </div>
    </Empty>
  )
}
/** Draws the answer, the wait before it, or why there is none. */
export function Loaded<Data>({
  asked,
  repo,
  wait,
  children,
}: {
  asked: Asked<Data>
  repo: string
  wait?: ReactNode
  children: (data: Data) => ReactNode
}) {
  if (asked.error) return <Refused asked={asked} repo={repo} />
  return asked.data === undefined ? (wait ?? <Wait />) : <>{children(asked.data)}</>
}

export function Ago({ at }: { at: string }) {
  const { ago, when } = useWords()
  return (
    <time dateTime={at} title={when(at)}>
      {ago(at)}
    </time>
  )
}
export const Face = ({ person }: { person: { name: string; login: string } }) => (
  <Avatar name={person.name || person.login || '?'} repo={person.login ? `${person.login}/x` : ''} size="sm" />
)
export const FileIcon = ({ path }: { path: string }) => {
  const kind = kindOf(path)
  return (
    <span className="file-ico" style={{ '--hue': kind.hue }}>
      <Icon name={kind.icon} />
    </span>
  )
}
export const isMarked = (learner: Learner, sha: string) => Boolean(learner.commit) && sha.startsWith(learner.commit)
export const short = (ref: string) => (/^[0-9a-f]{40}$/.test(ref) ? ref.slice(0, 7) : ref)
export function MarkedFlag() {
  const { t } = useWords()
  return (
    <span className="chip tone-blue">
      <Icon name="medal" />
      {t('gh.marked')}
    </span>
  )
}
export function Allowance() {
  const { t } = useWords()
  const left = allowance()
  return <p className="note">{left ? t('gh.left', { a: left.rest, b: left.of }) : t('gh.live')}</p>
}
/** The marked version first, then every branch. */
export function RefMenu({
  learner,
  branches,
  value,
  onPick,
  marked = true,
}: {
  learner: Learner
  branches: Branch[]
  value: string
  onPick: (ref: string) => void
  marked?: boolean
}) {
  const { t } = useWords()
  const options = branches.map(branch => ({ value: branch.name, label: branch.name, icon: 'branch' }))
  if (marked) options.unshift({ value: learner.commit, label: `${t('gh.version')}, ${learner.commit.slice(0, 7)}`, icon: 'medal' })
  if (!options.some(one => one.value === value)) options.push({ value, label: short(value), icon: 'commit' })
  return (
    <Select
      label={t('gh.at')}
      icon="branch"
      options={options}
      value={[value]}
      testid="learner-ref"
      onPick={([ref]) => {
        onPick(ref ?? '')
      }}
    />
  )
}
export function bytesOf(size: number, num: (value: number) => string): string {
  if (size < 1024) return `${num(size)} B`
  return size < 1_048_576 ? `${num(size / 1024)} KB` : `${num(size / 1_048_576)} MB`
}
