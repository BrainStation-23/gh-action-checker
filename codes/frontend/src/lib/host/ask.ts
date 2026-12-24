// Public answers of the code host, read by the visitor's browser: no token, nothing sent but the repo's name. Answers are
// kept for a while (site.yml), because a host allows only so many unsigned questions an hour.
import type { CardTrouble } from '@/lib/enums.generated'
import { keepFew } from '@/lib/few'
import { HostError } from '@/lib/host/types'
import { tell } from '@/lib/http'
import { learn } from '@/lib/secrets'
import { kindOf } from '@/lib/trouble'

let left: { rest: number; limit: number } | null = null
/** Questions left this hour, when the host says so. */
export const allowance = () => left

const numberOf = (answer: Response, name: string): number | null => {
  const said = answer.headers.get(`x-ratelimit-${name}`) ?? answer.headers.get(`ratelimit-${name}`)
  return said === null ? null : Number(said)
}

const OF_TROUBLE: Readonly<Partial<Record<CardTrouble, HostError['kind']>>> = { offline: 'offline', absent: 'missing' }
/** The site's own server, by the one way all pages ask it. */
async function askOwn(url: string): Promise<unknown> {
  const { data } = await tell(url, () => Promise.resolve()).catch((error: unknown) => {
    throw new HostError(OF_TROUBLE[kindOf(error)] ?? 'failed')
  })
  return data
}
const askJson = async (url: string): Promise<unknown> => (url.startsWith('/') ? askOwn(url) : (await ask(url)).json())

async function ask(url: string): Promise<Response> {
  const answer = await fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit' }).catch(() => {
    throw new HostError('offline')
  })
  const rest = numberOf(answer, 'remaining')
  if (rest !== null) left = { rest, limit: numberOf(answer, 'limit') ?? rest }
  if (answer.status === 429 || (answer.status === 403 && rest === 0)) throw new HostError('limit', (numberOf(answer, 'reset') ?? 0) * 1000)
  if (answer.status === 404 || answer.status === 422) throw new HostError('missing')
  if (answer.status === 409) throw new HostError('empty')
  if (!answer.ok) throw new HostError('failed')
  return answer
}

/** A file's text; bytes with a zero among the first are no text. */
export async function readText(url: string): Promise<string | null> {
  const bytes = new Uint8Array(await (await ask(url)).arrayBuffer())
  return bytes.subarray(0, 8000).includes(0) ? null : new TextDecoder().decode(bytes)
}

interface Entry {
  at: number
  data: unknown
}
const KEY = 'gac-host:'
const MOST = 80
const memory = new Map<string, Entry>()
const forget = (url: string) => {
  sessionStorage.removeItem(KEY + url)
}
function stored(url: string): Entry | null {
  const found = memory.get(url)
  if (found) return found
  try {
    return JSON.parse(sessionStorage.getItem(KEY + url) ?? 'null') as Entry | null
  } catch {
    return null
  }
}
function store(url: string, entry: Entry): void {
  try {
    keepFew(memory, url, entry, MOST, forget)
    sessionStorage.setItem(KEY + url, JSON.stringify(entry))
  } catch {
    /* full or private: memory is enough */
  }
}

const waiting = new Map<string, Promise<unknown>>()
/** Asks under one address and keeps each answer cut down to what the page shows. Two views asking at once share one request. */
export function keeper(address: string, minutes: number) {
  return <Raw, Kept>(path: string, keep: (data: Raw) => Kept): Promise<Kept> => {
    const url = address + path
    const entry = stored(url)
    if (entry && Date.now() - entry.at < minutes * 60_000) {
      learn(entry.data)
      return Promise.resolve(entry.data as Kept)
    }
    const found = waiting.get(url)
    if (found) return found as Promise<Kept>
    const run = askJson(url)
      .then(data => {
        const kept = keep(data as Raw)
        learn(kept)
        store(url, { at: Date.now(), data: kept })
        return kept
      })
      .finally(() => {
        waiting.delete(url)
      })
    waiting.set(url, run)
    return run
  }
}

export const word = encodeURIComponent
export const pathOf = (path: string) => path.split('/').map(word).join('/')
