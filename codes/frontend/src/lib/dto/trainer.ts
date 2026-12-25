// What only a trainer reads (codes/backend/app/api_trainer.py).
import type { AlertKind, AlertWay, RepoState } from '@/lib/enums.generated'

/** One repo of a pair: how many of its lines the other has too. */
export interface AlikeSide {
  learner: string
  lines: number
  of: number
  files: number
  share: number
}
export interface AlikePair {
  /** enough is shared to read it */
  look: boolean
  sides: AlikeSide[]
}
export interface AlikeModule {
  repos: number
  /** how many pairs were compared; `pairs` are those that share anything, the most first */
  compared: number
  pairs: AlikePair[]
  /** learners whose repo could not be compared */
  missing: string[]
  /** so many lines in a row count */
  run: number
  look: { lines: number; share: number }
}
export interface Alike {
  state: RepoState
  modules: Record<string, AlikeModule>
}
/** Lines that are the same in both: where they start in each file, and how they stand there. */
export interface SameLines {
  lines: number
  at: number[]
  text: string[][]
}
export interface SameFile {
  lines: number
  paths: string[]
  /** when each came into its repo, by its commit */
  since: string[]
  /** places that were left out */
  more: number
  blocks: SameLines[]
}
export interface Beside {
  /** files that were left out */
  more: number
  files: SameFile[]
}
export interface Note {
  id: string
  learner: string
  text: string
  at: string
}
export interface Notes {
  notes: Note[]
}
export interface AlertState {
  ways: AlertWay[]
  about: AlertKind[]
  minutes: number
  hours: number
  last: { at: string; kind: AlertKind; ok: boolean } | null
}
export interface TrainerAnswers {
  alike: Alike
  notes: Notes
  alerts: AlertState
}
