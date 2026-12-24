// Shared by the learner page's tabs: the visitor's own choices, asking the code host, and the small pieces they all draw.
import { measured } from '@/lib/measured'
import { announcer } from '@/lib/store'
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { isCommit } from '@/lib/branch'
import { allowance, HostError, linkTo, type Branch, type CodeHost, type Trouble } from '@/lib/host'
import { kindOf } from '@/lib/highlight'
import { callout } from '@/lib/callout'
import type { Learner } from '@/lib/dto'
import { LANGUAGES, type Veil } from '@/lib/enums.generated'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Waits } from '@/components/shapes/tabs'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Refusal } from '@/components/ui/refusal'
import type { Option } from '@/components/ui/option'
import { Select } from '@/components/ui/select'

export const FIELDS = [
  { key: 'tab', values: ['marks', 'activity', 'ai', 'code', 'commits'], icons: ['medal', 'pulse', 'spark', 'code', 'commit'] },
  { key: 'marks', values: ['one', 'all'], icons: ['file', 'list'] },
  { key: 'ref', values: ['checked', 'default'], icons: ['passed', 'branch'] },
  { key: 'size', values: ['m', 's', 'l'], icons: ['level-2', 'level-1', 'level-3'] },
  { key: 'wrap', values: ['off', 'on'], icons: ['across', 'wrap'] },
  { key: 'numbers', values: ['on', 'off'], icons: ['hash', 'ignore'] },
  { key: 'side', values: ['on', 'off'], icons: ['columns', 'ignore'] },
  { key: 'motion', values: ['full', 'off'], icons: ['play', 'pause'] },
] as const
export type Choices = Record<(typeof FIELDS)[number]['key'], string>
const DEFAULTS = Object.fromEntries(FIELDS.map(field => [field.key, field.values[0]])) as Choices
const KEY = 'gac-learner'
const changes = announcer()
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
  changes.tell()
}
export function useChoices(): { all: Choices; own: Partial<Choices> } {
  const own = useSyncExternalStore(changes.watch, () => mine)
  return useMemo(() => ({ own, all: { ...DEFAULTS, ...own } }), [own])
}

/** What a tab needs: the learner, the code host, the address as values, and links made from new ones. */
export interface TabProps {
  learner: Learner
  host: CodeHost
  param: (name: string) => string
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
            error: error instanceof HostError ? error.kind : 'failed',
            resetAt: error instanceof HostError ? error.resetAt : 0,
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

/** What is coming, in its own shape. */
export function Wait({ children }: { children: ReactNode }) {
  const { translate } = useWords()
  return <Waits says={translate('gh.loading')}>{children}</Waits>
}
function Refused({ asked, repo }: { asked: Asked<unknown>; repo: string }) {
  const error = asked.error || 'failed'
  const { translate, digits, lang, site } = useWords()
  const time = new Date(asked.resetAt).toLocaleTimeString(LANGUAGES[lang].locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  return (
    <section className="panel troubled">
      <Refusal
        says={error}
        title={translate(`gh.${error}`)}
        why={translate(`gh.${error}.text`, { time: digits(time) })}
        page={linkTo(site.host, 'repo', repo)}
        testid="learner-retry"
        onAgain={asked.again}
      />
    </section>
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
  wait: ReactNode
  children: (data: Data) => ReactNode
}) {
  if (asked.error) return <Refused asked={asked} repo={repo} />
  return asked.data === undefined ? <Wait>{wait}</Wait> : <>{children(asked.data)}</>
}

export function Ago({ time }: { time: string }) {
  const { ago, when } = useWords()
  return (
    <time dateTime={time} data-tells="date" {...callout({ title: when(time), titleTells: 'date' })}>
      {ago(time)}
    </time>
  )
}
export const Face = ({ person }: { person: { name: string; login: string } }) => (
  <Avatar name={person.name || person.login || '?'} repo={person.login ? `${person.login}/x` : ''} size="sm" />
)
export const FileIcon = ({ path }: { path: string }) => {
  const kind = kindOf(path)
  return (
    <span className="file-ico" {...measured({ hue: kind.hue })}>
      <Icon name={kind.icon} />
    </span>
  )
}
/** A name or a number that says in a callout what it means and how to read it. */
export const Hint = ({ title, note, children }: { title: string; note: string; children: ReactNode }) => (
  <span className="term" tabIndex={0} {...callout({ title, note, icon: 'help' })}>
    {children}
  </span>
)
/** The way out of a row to the same thing on the code host. */
export function OutLink({ href, label, note, tells }: { href: string; label: string; note: string; tells?: Veil }) {
  const { site } = useWords()
  return (
    <Link
      className="btn quiet square"
      href={href}
      aria-label={`${label}: ${note}`}
      {...callout({ title: label, note, icon: site.host.icon, noteTells: tells })}
    >
      <Icon name="out" />
    </Link>
  )
}
export const isMarked = (learner: Learner, sha: string) => Boolean(learner.commit) && sha.startsWith(learner.commit)
export const short = (ref: string) => (isCommit(ref) ? ref.slice(0, 7) : ref)
export function MarkedFlag() {
  const { translate } = useWords()
  return (
    <span className="chip tone-blue">
      <Icon name="medal" />
      {translate('gh.marked')}
    </span>
  )
}
/** What is left of the code host's free requests. The server's own copy asks for none. */
export function Allowance({ host }: { host: CodeHost }) {
  const { translate } = useWords()
  const left = host.deep ? null : allowance()
  return left && <p className="note">{translate('gh.left', { a: left.rest, b: left.limit })}</p>
}
/** The marked version first, then every branch. */
export function RefMenu({
  learner,
  branches,
  value,
  onPick,
}: {
  learner: Learner
  branches: Branch[]
  value: string
  onPick: (ref: string) => void
}) {
  const { translate } = useWords()
  const options: Option[] = branches.map(branch => ({ value: branch.name, label: branch.name, icon: 'branch', tells: 'branch' as const }))
  options.unshift({ value: learner.commit, label: `${translate('gh.version')}, ${learner.commit.slice(0, 7)}`, icon: 'medal' })
  if (!options.some(one => one.value === value)) options.push({ value, label: short(value), icon: 'commit' })
  return (
    <Select
      label={translate('gh.at')}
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
