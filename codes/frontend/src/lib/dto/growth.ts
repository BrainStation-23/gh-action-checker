// How a repo grew (codes/backend/app/modules/activity/growth.py).
import type { CommitKind, CommitSize, GrowthSign, Milestone, RepoState } from '@/lib/enums.generated'

/** Lines by kind of file, in the order of FILE_KIND. */
export type Sizes = readonly number[]
export type Tally = readonly [part: number, whole: number]
export type Signs = Readonly<Record<GrowthSign, Tally | null>>

/** A repo with commits, in small: up to sixty moments of the branch that is marked. */
export interface GrowthRow {
  state: RepoState
  branch: string
  /** the ones that count */
  commits: number
  /** made after the lock */
  later: number
  first: string
  last: string
  /** the lines at the last commit that counts */
  sizes: Sizes
  /** seconds since 1970, then the lines by kind */
  points: readonly (readonly number[])[]
  signs: Signs
  until: string
}
export interface Growth {
  /** a repo still being read, one that could not be, and an empty one have a state and nothing else */
  learners: Readonly<Record<string, GrowthRow | { state: RepoState }>>
}

export interface GrowthStep {
  sha: string
  at: string
  /** place in `people` */
  who: number
  title: string
  kind: CommitKind
  size: CommitSize
  added: number
  removed: number
  files: number
  signed: boolean
  sizes: Sizes
  /** lines it added by kind of file, null for a kind it did not touch */
  fresh: readonly (number | null)[]
  firsts: readonly Milestone[]
  /** the most changed files: path, added, removed */
  top: readonly (readonly [path: string, added: number, removed: number])[]
}
export interface Grown {
  branch: string
  branches: readonly { name: string; commits: number; checked: boolean }[]
  /** the step that held when the repo was checked */
  checked: number | null
  /** the first step after the lock date */
  locked: number | null
  until: string
  /** first commits left out of a very long branch */
  skipped: number
  /** how far the sum of the commits was from the real number of lines */
  off: number
  signs: Signs
  /** the most lines a commit can change and still count as small */
  few: number
  people: readonly string[]
  steps: readonly GrowthStep[]
}
