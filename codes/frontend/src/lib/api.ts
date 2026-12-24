// Every read from the app's own API. A page suspends until its data is here; a new version of the files on the
// server drops what was kept, so an open page follows the repo without a reload. A read that failed is kept too, until
// its card, another page or a server that answers again asks anew.
import { announcer } from '@/lib/store'
import { use, useSyncExternalStore } from 'react'
import { noteBuild } from '@/lib/build'
import { LANGS } from '@/lib/enums'
import { suspect } from '@/lib/outage'
import type { Answers, ApiList, Digest, Doc, Grown, Lang, RepoAnswers, ReportPage, Site } from '@/lib/dto'
import type { DigestName, ReportName } from '@/lib/enums.generated'
import { keepFew } from '@/lib/few'
import { became, held } from '@/lib/held'
import { learn } from '@/lib/secrets'
import { kindOf, onNextPage, Trouble } from '@/lib/trouble'
import { startHiding } from '@/lib/veil'

export type { Lang }

type Get<Data = unknown> = (url: string) => Promise<Data>
/** An answer with how it is read, for when it is asked again. */
interface Kept {
  asked: Promise<unknown>
  get: Get
}
const kept = new Map<string, Kept>()
const changes = announcer()
let round = 0
let version = ''

const SERVER_FAULT = 500
const NOT_READY: readonly number[] = [408, 425, 429, 502, 503, 504]
const FIRST_WAIT_MS = 400
/* What the server's settings say; these hold until its first answer. */
let asking: Site['asking'] = { auto: false, checkSeconds: 30, choices: [], seconds: 30, retries: 2 }

declare global {
  interface Window {
    /** The answers public/theme.js asked for while the code was still on its way; null where none came. */
    early?: Map<string, Promise<Response | null>>
  }
}
function earlyOf(url: string): Promise<Response | null> | undefined {
  const found = window.early?.get(url)
  window.early?.delete(url)
  return found
}

type Again = () => Promise<void>
const noAnswer = (again: Again) => new Trouble(navigator.onLine ? 'silent' : 'offline', again)
const troubleOf = (status: number): Trouble['kind'] => {
  if (NOT_READY.includes(status)) return 'silent'
  return status >= SERVER_FAULT ? 'server' : 'absent'
}
/** The number the server's log has for its own fault. */
async function numberOf(answer: Response): Promise<string> {
  const said: unknown = await answer.json().catch(() => null)
  const number = typeof said === 'object' && said !== null && 'fault' in said ? said.fault : answer.headers.get('X-Request-ID')
  return typeof number === 'string' ? number : ''
}
/** The answer's data. One cut short, or that is no data at all, is a trouble of its own. */
async function dataOf(answer: Response, again: Again): Promise<object> {
  const data: unknown = await answer.json().catch((error: unknown) => {
    if (error instanceof SyntaxError) return null
    throw noAnswer(again)
  })
  if (typeof data === 'object' && data !== null) return data
  throw new Trouble('garbled', again)
}

/** The mark the server gave an answer (its ETag): the same mark is the same answer. */
const marks = new WeakMap<object, string>()
const markOf = (data: unknown) => (typeof data === 'object' && data !== null ? marks.get(data) : undefined)

/** Reads an address once. What goes wrong is a `Trouble`; `again` is what its card does when it is told to. */
export async function once<Data>(url: string, again: Again = () => refresh([url])): Promise<Data> {
  const early = await earlyOf(url)
  const answer =
    early ??
    (await fetch(url, { signal: AbortSignal.timeout(asking.seconds * 1000) }).catch(() => {
      throw noAnswer(again)
    }))
  if (!answer.ok) {
    const kind = troubleOf(answer.status)
    throw new Trouble(kind, again, kind === 'server' ? await numberOf(answer) : '')
  }
  noteBuild(answer.headers.get('X-Pages'))
  const data = await dataOf(answer, again)
  learn(data)
  if (url.startsWith('/api/site?')) startHiding((data as Site).hidden)
  const mark = answer.headers.get('ETag')
  if (mark) marks.set(data, mark)
  return data as Data
}

/** Tries again when no whole answer came; each wait is twice as long. */
async function read<Data>(url: string, tried = 0): Promise<Data> {
  try {
    return await once<Data>(url)
  } catch (error) {
    const mayPass = ['silent', 'garbled'].includes(kindOf(error))
    if (!mayPass || tried >= asking.retries) throw error
    await new Promise(done => {
      window.setTimeout(done, FIRST_WAIT_MS * 2 ** tried)
    })
    return read(url, tried + 1)
  }
}

const isUnanswered = (error: unknown) => ['silent', 'offline'].includes(kindOf(error))
/** A read that got no answer, or a server's own fault, may be the whole server. */
export const wonder = (error: unknown) => {
  if (['silent', 'server'].includes(kindOf(error))) void suspect()
}
function hold<Data>(url: string, asked: Promise<Data>, get: Get<Data>): Promise<Data> {
  kept.set(url, { asked, get })
  asked.catch((error: unknown) => {
    wonder(error)
    onNextPage(() => {
      if (kept.get(url)?.asked === asked) kept.delete(url)
    })
  })
  return asked
}
function keep<Data>(url: string, get: Get<Data> = one => read<Data>(one)): Promise<Data> {
  const found = kept.get(url)
  return found ? (found.asked as Promise<Data>) : hold(url, held(get(url)), get)
}

const RECENT = 40
const recent = new Map<string, true>()
/** Like `keep`, for answers there is no end of: every person, document and filter is another one. Only the latest stay. */
function keepRecent<Data>(url: string, get: Get<Data>): Promise<Data> {
  keepFew(recent, url, true, RECENT, oldest => kept.delete(oldest))
  return keep(url, get)
}

export const ask = <Name extends keyof Answers>(name: Name, lang: Lang): Promise<Answers[Name]> => keep(`/api/${name}?lang=${lang}`)
const absent = (error: unknown): null => {
  if (kindOf(error) === 'absent') return null
  throw error
}
const spared = new WeakMap<Promise<unknown>, Promise<unknown>>()
/** An answer the page can do without: null when it did not come. The card that shows it uses `ask` and says why. */
export function useMaybe<Name extends keyof Answers>(name: Name, lang: Lang): Answers[Name] | null {
  useRound()
  const asked = ask(name, lang)
  if (became(asked).status === 'fulfilled') return use(asked)
  const found = spared.get(asked) as Promise<Answers[Name] | null> | undefined
  const safe = found ?? held(asked.catch(() => null))
  if (!found) spared.set(asked, safe)
  return use(safe)
}
export const askApi = (lang: Lang): Promise<ApiList> => keep(`/api/endpoints?lang=${lang}`)
/** A document, or null when there is none by that name; with no name, the README. */
export function askDoc(key: string, lang: Lang): Promise<Doc | null> {
  return keepRecent<Doc | null>(`/api/docs/${key || 'readme'}?lang=${lang}`, url => read<Doc>(url).catch(absent))
}
/** How one repo grew, commit by commit; without a branch, or with one that is gone, the one that is marked. Null when
    there is nothing to show. */
export const askGrown = (learner: string, branch = ''): Promise<Grown | null> =>
  keepRecent<Grown | null>(`/api/growth/${encodeURIComponent(learner)}${branch && `?ref=${encodeURIComponent(branch)}`}`, async url => {
    const grown = await read<Grown>(url).catch(absent)
    return grown ?? (branch ? askGrown(learner) : null)
  })

/** One branch of a repo counted by itself; without a name, the whole repo with all its details. Null when there is no such branch. */
export const askWork = (learner: string, branch: string): Promise<RepoAnswers['work'] | null> =>
  keepRecent<RepoAnswers['work'] | null>(`/api/repos/${encodeURIComponent(learner)}/work${branch && `?ref=${encodeURIComponent(branch)}`}`, url =>
    read<RepoAnswers['work']>(url).catch(absent),
  )

/** A drawn report of a group or a person; the current group without one. Null when there is no such one. */
export function askDigest(name: DigestName, subject: string, lang: Lang): Promise<Digest | null> {
  return keepRecent<Digest | null>(`/api/digests/${name}?of=${encodeURIComponent(subject)}&lang=${lang}`, url =>
    read<Digest>(url).catch(absent),
  )
}

/** One page of a report, or null when its filters make no sense. */
export function askRows(name: ReportName, lang: Lang, query: string): Promise<ReportPage | null> {
  return keepRecent<ReportPage | null>(`/api/reports/${name}?lang=${lang}${query && `&${query}`}`, one =>
    read<ReportPage>(one).catch(absent),
  )
}

/** An answer that came back the same stays the very same object: nothing that is drawn from it is drawn again. */
const isSame = (one: Promise<unknown> | undefined, other: Promise<unknown>): boolean => {
  const mark = markOf(became(one).value)
  return mark !== undefined && mark === markOf(became(other).value)
}
/** Loads the new answers first and shows them together, so nothing on the page blinks. What was good before stays. */
export async function refresh(urls: readonly string[] = [...kept.keys()]): Promise<void> {
  const fresh = urls.map(url => {
    const before = kept.get(url)
    const get = before?.get ?? read
    return { url, get, asked: held(get(url)), isGone: () => before !== undefined && !kept.has(url) }
  })
  await Promise.allSettled(fresh.map(({ asked }) => asked))
  const changed = fresh.filter(({ url, asked, isGone }) => !isGone() && !isSame(kept.get(url)?.asked, asked))
  for (const { url, get, asked } of changed)
    if (became(asked).status === 'fulfilled' || became(kept.get(url)?.asked).status !== 'fulfilled') void hold(url, asked, get)
  if (!changed.some(({ asked }) => became(asked).status === 'fulfilled')) return
  round += 1
  changes.tell()
}

export const useRound = (): number => useSyncExternalStore(changes.watch, () => round)

/** Reads the pages again when the files on the server are newer, and gives what the site says of itself. */
export async function checkNow(): Promise<Site> {
  /* the first look is at the answer the page was drawn from */
  const site = version ? read<Site>('/api/site?lang=en') : ask('site', LANGS.or(document.documentElement.lang, 'en'))
  const found = await site
  const now = found.version
  asking = found.asking
  if (version && now !== version) await refresh()
  /* the server answers again: what it did not answer before is asked anew */
  const unanswered = [...kept].filter(([, { asked }]) => isUnanswered(became(asked).reason)).map(([url]) => url)
  if (unanswered.length) await refresh(unanswered)
  version = now
  return found
}
/** Asks now instead of at the next turn: something on the page is still being made. */
export const checkSoon = (): void => {
  checkNow().catch(wonder)
}
