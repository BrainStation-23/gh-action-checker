// Why marks changed (codes/backend/app/modules/activity/past.py).
import type { RepoState, ShiftCause, Status } from '@/lib/enums.generated'

/** One side of a comparison, then the other. */
export type Sides<Value> = readonly [before: Value, after: Value]

interface Moved {
  /** null: their first check */
  before: number | null
  after: number
  /** everything known to have changed; empty while the check is not in the saved history */
  causes: readonly ShiftCause[]
}
export interface PastRow extends Moved {
  learner: string
  /** the items that moved, those that moved the most first */
  items: readonly { key: string; points: number }[]
}
export interface PastCheck {
  id: string
  at: string
  run: string
  learners: readonly PastRow[]
}
/** The checks of every module that moved anyone's marks, the newest first. */
export interface Past {
  state: RepoState
  modules: Readonly<Record<string, readonly PastCheck[]>>
}

export interface ShiftItem {
  key: string
  title: string
  /** of the whole, in percent */
  points: number
  status: Sides<Status>
  earned: Sides<number>
  marks: Sides<number>
  detail: Sides<string>
}
export interface Shift extends Moved {
  at: string
  run: string
  commits: Sides<string>
  /** the commits that changed the checker, and how many more there are */
  checker: readonly { id: string; made: string; said: string }[]
  more: number
  items: readonly ShiftItem[]
}
export interface Shifts {
  state: RepoState
  changes: readonly Shift[]
}
