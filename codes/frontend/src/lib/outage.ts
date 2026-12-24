// Whether the server is down. A failed read only raises the question; /api/health answers it, twice, before the page is covered.
import { announcer } from '@/lib/store'
import { useSyncExternalStore } from 'react'
import type { HealthCheck } from '@/lib/dto'
import { answerOf, readJson } from '@/lib/http'
import { SITE_PART } from '@/lib/enums.generated'

export interface Health {
  /** something answered, whatever it said */
  answered: boolean
  /** the device itself has no network */
  offline: boolean
  ok: boolean
  checks: readonly HealthCheck[]
}
export interface Outage {
  since: number
  health: Health
}
const ANSWERED = 200
const PATIENCE_MS = 4000
const SECOND_LOOK_MS = 1200
const silent = (): Health => ({ answered: false, offline: !navigator.onLine, ok: false, checks: [] })

const isCheck = (value: unknown): value is HealthCheck =>
  typeof value === 'object' && value !== null && 'part' in value && 'up' in value && SITE_PART.some(part => part === value.part)

export async function askHealth(): Promise<Health> {
  const answer = await answerOf('/api/health', { timeout: PATIENCE_MS })
  const body = answer && readJson(answer.data)
  if (typeof body !== 'object' || body === null) return silent()
  const checks: unknown = 'checks' in body ? body.checks : []
  return { answered: true, offline: false, ok: answer?.status === ANSWERED, checks: Array.isArray(checks) ? checks.filter(isCheck) : [] }
}

let outage: Outage | null = null
let asking: Promise<boolean> | null = null
const changes = announcer()

async function decide(): Promise<boolean> {
  const since = Date.now()
  if ((await askHealth()).ok) return false
  await new Promise(done => {
    window.setTimeout(done, SECOND_LOOK_MS)
  })
  const health = await askHealth()
  if (health.ok) return false
  outage = { since, health }
  changes.tell()
  return true
}

/** Something failed the way it does when the server is down. True when it is. */
export function suspect(): Promise<boolean> {
  if (outage) return Promise.resolve(true)
  asking ??= decide().finally(() => {
    asking = null
  })
  return asking
}

export const useOutage = (): Outage | null => useSyncExternalStore(changes.watch, () => outage)
