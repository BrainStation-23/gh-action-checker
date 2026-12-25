// The trainer's key for as long as this tab is open. It goes with the questions of the trainer's part and with no other.
import { storeOf } from '@/lib/store'

const KEY = 'gac-trainer-key'
export const TRAINER_PART = '/api/trainer/'
/** A header and never a part of an address: those are kept in histories and logs. */
export const KEY_HEADER = 'X-Checker-Key'

function read(): string {
  try {
    return sessionStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}
const kept = storeOf(read())
export const trainerKey = kept.read
export const useTrainerKey = kept.useValue
/** An empty one locks the part again. */
export function keepKey(key: string): void {
  try {
    if (key) sessionStorage.setItem(KEY, key)
    else sessionStorage.removeItem(KEY)
  } catch {
    /* private mode: it lasts for this page only */
  }
  kept.write(key)
}
