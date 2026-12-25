// Whether the trainer's part is open to this reader (codes/backend/app/doors.py decides; this only shows it).
import { forgetTrainer } from '@/lib/api'
import type { Site } from '@/lib/dto'
import { answerOf } from '@/lib/http'
import { keepKey, KEY_HEADER, TRAINER_PART, useTrainerKey } from '@/lib/trainer-key'

export type Tried = 'in' | 'wrong' | 'often' | 'silent'
/** What a header can carry. */
const PLAIN = /^[\x21-\x7e]+$/
const SAYS: Readonly<Record<number, Tried>> = { 200: 'in', 401: 'wrong', 429: 'often' }

export async function tryKey(typed: string): Promise<Tried> {
  const key = typed.trim()
  if (!PLAIN.test(key)) return 'wrong'
  const answer = await answerOf(`${TRAINER_PART}alerts`, { headers: { [KEY_HEADER]: key } })
  const tried = SAYS[answer?.status ?? 0] ?? 'silent'
  if (tried === 'in') {
    forgetTrainer()
    keepKey(key)
  }
  return tried
}
export function lockAgain(): void {
  keepKey('')
  forgetTrainer()
}

export function useIsTrainer({ trainer }: Pick<Site, 'trainer'>): boolean {
  const key = useTrainerKey()
  return trainer === 'open' || (trainer === 'key' && key !== '')
}
