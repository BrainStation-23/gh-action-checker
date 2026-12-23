// How the page draws an answer: its sign, and the colour of its status.
import type { ApiAnswer, Endpoint } from '@/lib/dto'
import type { ApiCase, ApiPart } from '@/lib/enums.generated'

export const PART_ICON: Readonly<Record<ApiPart, string>> = {
  pages: 'pages',
  repos: 'fork',
  runs: 'play',
  reports: 'report',
  upkeep: 'server',
}
export const CASE_ICON: Readonly<Record<ApiCase, string>> = {
  ready: 's-pass',
  spare: 's-partial',
  started: 'play',
  noted: 'audit',
  same: 'repeat',
  bangla: 'lang',
  empty: 's-na',
  past_end: 'papers',
  waiting: 'timer',
  old: 'clock',
  faulty: 'file',
  limit: 'gauge',
  sign_in: 'key',
  gone: 'ignore',
  off: 'pause',
  wrong_host: 'badge',
  stranger: 'shield',
  unknown: 'question',
  busy: 'sync',
  long: 'across',
  value: 'list',
  filter: 'filter',
  needed: 'flag',
  body: 'code',
  often: 'alarm',
  broke: 'bug',
  down: 's-fail',
}
/** Answers that went the way they were meant to. The rest are the edges. */
const PLAIN: readonly ApiCase[] = ['ready', 'started', 'noted']

const TONES = ['', '', 'green', 'blue', 'amber', 'red'] as const
export const toneOf = (status: number): string => `tone-${TONES[Math.floor(status / 100)] ?? 'grey'}`
const STATUS_ICONS = ['', '', 's-pass', 'repeat', 's-missing', 's-fail'] as const
export const statusIcon = (status: number): string => STATUS_ICONS[Math.floor(status / 100)] ?? 's-na'

export const idOf = (answer: ApiAnswer): string => [answer.status, answer.case, answer.about].filter(Boolean).join('.')
export const edgesOf = (endpoint: Endpoint): ApiAnswer[] => endpoint.cases.filter(one => !PLAIN.includes(one.case))

const KILO = 1024
/** A length in the unit that reads best. */
export const sizeOf = (bytes: number, num: (value: number) => string): string =>
  bytes < KILO ? `${num(bytes)} B` : `${num(bytes / KILO)} KB`

/** Whether every word that was typed is in one of the texts. */
export function hasAll(find: string, ...texts: string[]): boolean {
  const inside = texts.join(' ').toLowerCase()
  return find
    .toLowerCase()
    .split(/\s+/)
    .every(word => inside.includes(word))
}
