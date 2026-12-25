// The one way these pages ask their own server. What holds for every question is said here once: how long it may take, how
// often it is asked again, the number that finds it in the server's log, and what a failure is called. The settings of the
// server say how long and how often (PAGE_SECONDS, PAGE_RETRIES, PAGE_WAIT_MS).
import axios, { AxiosError, type AxiosRequestConfig, type AxiosResponse } from 'axios'
import { noteBuild } from '@/lib/build'
import type { Site } from '@/lib/dto'
import { keepKey, KEY_HEADER, TRAINER_PART, trainerKey } from '@/lib/trainer-key'
import { NO_QUESTION, Trouble, type Question } from '@/lib/trouble'

declare global {
  interface Window {
    /** The answers public/theme.js asked for while the code was still on its way; null where none came. */
    early?: Map<string, Promise<Response | null>>
  }
}
type Rules = Pick<Site['asking'], 'seconds' | 'retries' | 'waitMs'>
/** These hold until the server's first answer. */
let rules: Rules = { seconds: 30, retries: 2, waitMs: 400 }

const NUMBER = 'X-Request-ID'
const [LOCKED, SERVER_FAULT, NO_ANSWER] = [401, 500, 503]
const NOT_READY: readonly number[] = [408, 425, 429, 502, NO_ANSWER, 504]
const HALF = 8

/** The number of one question: the server's log and the page's both carry it. */
const newNumber = () => [...crypto.getRandomValues(new Uint8Array(HALF))].map(one => one.toString(16).padStart(2, '0')).join('')

const pathOf = (input: URL | Request | string): string =>
  input instanceof Request ? input.url.replace(location.origin, '') : String(input)
/** An answer that is already on its way is not asked for twice. */
async function send(input: URL | Request | string, init?: RequestInit): Promise<Response> {
  const path = pathOf(input)
  const early = window.early?.get(path)
  window.early?.delete(path)
  return (await early) ?? fetch(input, init)
}

export const http = axios.create({
  adapter: 'fetch',
  env: { fetch: send },
  timeout: rules.seconds * 1000,
  responseType: 'text',
  /* a text stays a text: one that is cut short is told apart below */
  transformResponse: [],
})
export function setRules({ seconds, retries, waitMs }: Rules): void {
  rules = { seconds, retries, waitMs }
  http.defaults.timeout = seconds * 1000
}

/** A header of the answer, or null. */
export function headerOf(answer: AxiosResponse, name: string): string | null {
  const said: unknown = answer.headers[name.toLowerCase()]
  return typeof said === 'string' ? said : null
}

/* These have the id of a learner or a commit in their path, which no log may hold. */
const WITH_ID = /^(\/api\/(?:repos|growth|runs|trainer\/notes)\/)[^/]+/
const WITH_TWO = /^(\/api\/trainer\/alike\/).+/
const routeOf = (url: string) => (url.split('?')[0] ?? '').replace(WITH_ID, '$1{id}').replace(WITH_TWO, '$1{id}/{id}')

const asked = new WeakMap<object, number>()
http.interceptors.request.use(config => {
  config.headers.set(NUMBER, newNumber())
  /* the server takes a change only from its own pages */
  if (config.method !== 'get') config.headers.set('X-Checker-Sync', '1')
  if (config.url?.startsWith(TRAINER_PART) && trainerKey() && !config.headers.has(KEY_HEADER)) config.headers.set(KEY_HEADER, trainerKey())
  asked.set(config, performance.now())
  return config
})

/** The server says of its own fault that it broke; without that word it is slow, or something before it is. */
function kindOfAnswer({ status, data }: AxiosResponse<unknown>): Trouble['kind'] {
  if (status === NO_ANSWER && typeof data === 'string' && data.includes('"fault"')) return 'server'
  if (NOT_READY.includes(status)) return 'silent'
  return status >= SERVER_FAULT ? 'server' : 'absent'
}
function questionOf({ config, response }: AxiosError): Question {
  if (!config) return NO_QUESTION
  const sent: unknown = config.headers.get(NUMBER)
  return {
    asked: routeOf(config.url ?? ''),
    number: (response && headerOf(response, NUMBER)) ?? (typeof sent === 'string' ? sent : ''),
    status: response?.status ?? 0,
    tookMs: Math.round(performance.now() - (asked.get(config) ?? performance.now())),
  }
}
const nothing = () => Promise.resolve()
/** What went wrong, in the page's own words. */
function troubleOf(error: unknown): unknown {
  if (!(error instanceof AxiosError)) return error
  const none = navigator.onLine ? 'silent' : 'offline'
  return new Trouble(error.response ? kindOfAnswer(error.response) : none, nothing, questionOf(error))
}
http.interceptors.response.use(
  answer => {
    noteBuild(headerOf(answer, 'X-Pages'))
    return answer
  },
  (error: unknown) => {
    /* the key was changed on the server */
    if (error instanceof AxiosError && error.response?.status === LOCKED) keepKey('')
    throw troubleOf(error)
  },
)

/** An answer whatever its status, for who reads the status themself. Null when none came. */
export const answerOf = (url: string, options: AxiosRequestConfig = {}): Promise<AxiosResponse<string> | null> =>
  http.request<string>({ url, validateStatus: () => true, fetchOptions: { cache: 'no-store' }, ...options }).catch(() => null)

export function readJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

export interface Told {
  data: object
  /** the mark the server gave the answer (its ETag): the same mark is the same answer */
  mark: string | null
}
/** Reads an address once. What goes wrong is a `Trouble`; `again` is what its card does when it is told to. */
export async function tell(url: string, again: Trouble['again']): Promise<Told> {
  const answer = await http.get<string>(url).catch((error: unknown) => {
    throw error instanceof Trouble ? error.with(again) : error
  })
  const data = readJson(answer.data)
  if (typeof data === 'object' && data !== null) return { data, mark: headerOf(answer, 'ETag') }
  const question = questionOf(new AxiosError('garbled', undefined, answer.config, undefined, answer))
  throw new Trouble('garbled', again, question)
}

/** Tries again when no whole answer came; each wait is twice as long. */
export async function insist<Data>(read: () => Promise<Data>, tried = 0): Promise<Data> {
  try {
    return await read()
  } catch (error) {
    const mayPass = error instanceof Trouble && ['silent', 'garbled'].includes(error.kind)
    if (!mayPass || tried >= rules.retries) throw error
    await new Promise(done => {
      window.setTimeout(done, rules.waitMs * 2 ** tried)
    })
    return insist(read, tried + 1)
  }
}
