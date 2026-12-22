// Every read from the app's own API. A page suspends until its data is here; a new version of the files on the
// server drops what was kept, so an open page follows the repo without a reload.
import { useSyncExternalStore } from 'react'
import type { Answers, Doc, Lang, Site } from '@/lib/dto'

export type { Lang }

export class ApiError extends Error {
  readonly status: number
  constructor(status: number) {
    super(`The API answered ${status}`)
    this.status = status
  }
}

const kept = new Map<string, Promise<unknown>>()
const watchers = new Set<() => void>()
let round = 0
let version = ''

async function read<Data>(url: string): Promise<Data> {
  const answer = await fetch(url).catch(() => {
    throw new ApiError(0)
  })
  if (!answer.ok) throw new ApiError(answer.status)
  return (await answer.json()) as Data
}

function keep<Data>(url: string, get: (url: string) => Promise<Data> = read): Promise<Data> {
  const found = kept.get(url)
  if (found) return found as Promise<Data>
  const asked = get(url)
  asked.catch(() => {
    if (kept.get(url) === asked) kept.delete(url)
  })
  kept.set(url, asked)
  return asked
}

export const ask = <Name extends keyof Answers>(name: Name, lang: Lang): Promise<Answers[Name]> => keep(`/api/${name}?lang=${lang}`)
const absent = (error: unknown): null => {
  if (error instanceof ApiError && (error.status === 404 || error.status === 422)) return null
  throw error
}
/** A document, or null when there is none by that name. */
export function askDoc(key: string, lang: Lang): Promise<Doc | null> {
  return keep<Doc | null>(`/api/docs/${key}?lang=${lang}`, url => read<Doc>(url).catch(absent))
}

/** Loads the new answers first and shows them together, so nothing on the page blinks. */
export async function refresh(): Promise<void> {
  const urls = [...kept.keys()]
  const fresh = await Promise.allSettled(urls.map(url => read<unknown>(url)))
  urls.forEach((url, index) => {
    const answer = fresh[index]
    if (answer?.status === 'fulfilled') kept.set(url, Promise.resolve(answer.value))
  })
  round += 1
  for (const tell of watchers) tell()
}

export const useRound = (): number =>
  useSyncExternalStore(
    tell => {
      watchers.add(tell)
      return () => watchers.delete(tell)
    },
    () => round,
  )

const CHECK_EVERY = 30_000
async function look(): Promise<void> {
  if (document.hidden) return
  const { version: now } = await read<Site>('/api/site?lang=en')
  if (version && now !== version) await refresh()
  version = now
}
/** Asks now instead of at the next turn: something on the page is still being made. */
export const checkSoon = (): void => {
  look().catch(() => undefined)
}
export function watchFiles(): () => void {
  const run = () => {
    look().catch(() => undefined)
  }
  run()
  const timer = window.setInterval(run, CHECK_EVERY)
  document.addEventListener('visibilitychange', run)
  return () => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', run)
  }
}
