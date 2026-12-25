// Every read from the app's own API. A page suspends until its data is here; a new version of the files on the
// server drops what was kept, so an open page follows the repo without a reload. A read that failed is kept too, until
// its card, another page or a server that answers again asks anew.
import { announcer } from '@/lib/store'
import { use, useSyncExternalStore } from 'react'
import { FALLBACK, pageLang } from '@/lib/lang'
import { suspect } from '@/lib/outage'
import type { Answers, ApiList, Beside, Digest, Doc, Grown, Lang, RepoAnswers, ReportPage, Shifts, Site, TrainerAnswers } from '@/lib/dto'
import type { DigestName, ReportName } from '@/lib/enums.generated'
import { tellQuestion } from '@/lib/faults'
import { keepFew } from '@/lib/few'
import { became, held } from '@/lib/held'
import { insist, setRules, tell } from '@/lib/http'
import { learn } from '@/lib/secrets'
import { learnSigns } from '@/lib/signs'
import { TRAINER_PART } from '@/lib/trainer-key'
import { kindOf, NO_QUESTION, onNextPage, Trouble } from '@/lib/trouble'
import { startHiding } from '@/lib/veil'

export type { Lang }

type Get<Data = unknown> = (url: string) => Promise<Data>
/** An answer with how it is read, for when it is asked again. */
interface Kept {
  asked: Promise<unknown>
  get: Get
  /** the refresh it came with, or the last one before it */
  turn: number
}
const kept = new Map<string, Kept>()
const changes = announcer()
let round = 0
let turns = 0
let version = ''

/** The mark the server gave an answer (its ETag): the same mark is the same answer. */
const marks = new WeakMap<object, string>()
const markOf = (data: unknown) => (typeof data === 'object' && data !== null ? marks.get(data) : undefined)

/** What the rest of the pages has to know before anything is drawn. */
function learnSite(site: Site): void {
  startHiding(site.hidden)
  learnSigns(site)
}

type Again = () => Promise<void>
/** Reads an address once. What goes wrong is a `Trouble`; `again` is what its card does when it is told to. */
export async function once<Data>(url: string, again: Again = () => refresh([url])): Promise<Data> {
  const { data, mark } = await tell(url, again)
  learn(data)
  if (url.startsWith('/api/site?')) learnSite(data as Site)
  if (mark) marks.set(data, mark)
  return data as Data
}
const read = <Data>(url: string): Promise<Data> => insist(() => once<Data>(url))

const isUnanswered = (error: unknown) => ['silent', 'offline'].includes(kindOf(error))
/** A read that got no answer, or a server's own fault, may be the whole server. */
export const wonder = (error: unknown) => {
  if (['silent', 'server'].includes(kindOf(error))) void suspect()
}
function hold<Data>(url: string, asked: Promise<Data>, get: Get<Data>, turn = turns): Promise<Data> {
  kept.set(url, { asked, get, turn })
  asked.catch((error: unknown) => {
    wonder(error)
    tellQuestion(error)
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

/** Every change of one learner's marks, or null when nobody has that id. */
export const askShifts = (learner: string, lang: Lang): Promise<Shifts | null> =>
  keepRecent<Shifts | null>(`/api/past/${encodeURIComponent(learner)}?lang=${lang}`, url => read<Shifts>(url).catch(absent))

/** A field the server could not make is a trouble of the card that reads it, and of no other. */
function withLacking(work: RepoAnswers['work'], url: string): RepoAnswers['work'] {
  const again = () => refresh([url])
  for (const [field, number] of Object.entries(work.broken ?? {}))
    Object.defineProperty(work, field, {
      get: () => {
        throw new Trouble('server', again, { ...NO_QUESTION, asked: `/api/repos/{id}/work/${field}`, number })
      },
    })
  return work
}
/** One branch of a repo counted by itself; without a name, the whole repo with all its details. Null when there is no such branch. */
export const askWork = (learner: string, branch: string): Promise<RepoAnswers['work'] | null> =>
  keepRecent<RepoAnswers['work'] | null>(
    `/api/repos/${encodeURIComponent(learner)}/work${branch && `?ref=${encodeURIComponent(branch)}`}`,
    url => read<RepoAnswers['work']>(url).then(work => withLacking(work, url), absent),
  )

/** A drawn report of a group or a person; the current group without one. Null when there is no such one. */
export function askDigest(name: DigestName, subject: string, lang: Lang): Promise<Digest | null> {
  return keepRecent<Digest | null>(`/api/digests/${name}?of=${encodeURIComponent(subject)}&lang=${lang}`, url =>
    read<Digest>(url).catch(absent),
  )
}

/** What only a trainer reads; lib/http.ts sends the key with it. */
export const askTrainer = <Name extends keyof TrainerAnswers>(name: Name): Promise<TrainerAnswers[Name]> => keep(TRAINER_PART + name)
/** The same lines of two repos side by side, or null when one of them is gone. */
export const askBeside = (one: string, other: string): Promise<Beside | null> =>
  keepRecent<Beside | null>(`${TRAINER_PART}alike/${encodeURIComponent(one)}/${encodeURIComponent(other)}`, url =>
    read<Beside>(url).catch(absent),
  )
/** Nothing of the trainer's part stays behind once it is locked. */
export function forgetTrainer(): void {
  for (const url of [...kept.keys()]) if (url.startsWith(TRAINER_PART)) kept.delete(url)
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
/** Loads the new answers first and shows them together, so nothing on the page blinks. What was good before stays, and so
    does what a later refresh brought sooner. */
export async function refresh(urls: readonly string[] = [...kept.keys()]): Promise<void> {
  turns += 1
  const turn = turns
  const fresh = urls.map(url => {
    const before = kept.get(url)
    const get = before?.get ?? read
    const isLate = () => (kept.get(url)?.turn ?? (before ? Infinity : 0)) > turn
    return { url, get, asked: held(get(url)), isLate }
  })
  await Promise.allSettled(fresh.map(({ asked }) => asked))
  const changed = fresh.filter(({ url, asked, isLate }) => !isLate() && !isSame(kept.get(url)?.asked, asked))
  for (const { url, get, asked } of changed)
    if (became(asked).status === 'fulfilled' || became(kept.get(url)?.asked).status !== 'fulfilled') void hold(url, asked, get, turn)
  if (!changed.some(({ asked }) => became(asked).status === 'fulfilled')) return
  round += 1
  changes.tell()
}

export const useRound = (): number => useSyncExternalStore(changes.watch, () => round)

/** Reads the pages again when the files on the server are newer, and gives what the site says of itself. */
export async function checkNow(): Promise<Site> {
  /* the first look is at the answer the page was drawn from */
  const site = version ? read<Site>(`/api/site?lang=${FALLBACK}`) : ask('site', pageLang())
  const found = await site
  const now = found.version
  setRules(found.asking)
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
