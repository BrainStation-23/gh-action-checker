// The trainers' notes: they are written and removed on the server, and every list of them follows.
import { refresh } from '@/lib/api'
import { http } from '@/lib/http'
import { TRAINER_PART } from '@/lib/trainer-key'
import { Trouble } from '@/lib/trouble'

/** The most letters of one note (codes/backend/app/api_trainer.py). */
export const MOST_LETTERS = 2000
const NOTES = `${TRAINER_PART}notes`
const REFUSED = 422

export type Written = 'kept' | 'full' | 'failed'
/** Letters are counted before, so a refusal means there is no room for one more note. */
export async function writeNote(learner: string, text: string): Promise<Written> {
  try {
    await http.post(NOTES, { learner, text })
  } catch (error) {
    return error instanceof Trouble && error.question.status === REFUSED ? 'full' : 'failed'
  }
  await refresh([NOTES])
  return 'kept'
}
/** Whether it is gone; one that another trainer removed before is gone too. */
export async function removeNote(id: string): Promise<boolean> {
  const isGone = await http.post(`${NOTES}/${encodeURIComponent(id)}/remove`).then(
    () => true,
    (error: unknown) => error instanceof Trouble && error.kind === 'absent',
  )
  if (isGone) await refresh([NOTES])
  return isGone
}

/** What is being written, by learner: a pane that closes keeps it. */
const drafts = new Map<string, string>()
export const draftOf = (learner: string): string => drafts.get(learner) ?? ''
export const keepDraft = (learner: string, text: string): void => {
  if (text) drafts.set(learner, text)
  else drafts.delete(learner)
}
