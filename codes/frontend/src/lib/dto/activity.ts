import type { Lock } from '@/lib/dto/results'
import type { Look } from '@/lib/dto/site'
import type {
  ClaimKind,
  CommitKind,
  CommitSize,
  FileKind,
  Habit,
  LogEvent,
  ModelSource,
  ProofKind,
  RepoState,
  SampleKind,
  StagePhase,
  StageState,
  Strength,
  ToolKind,
} from '@/lib/enums.generated'

export interface Proof {
  kind: ProofKind
  count: number
  /** commits for a signed proof, `path` or `path:line` for the others */
  samples: string[]
  since: string
}
export interface ToolUse {
  key: string
  proofs: Proof[]
  strength: Strength
}
export interface Tool {
  key: string
  name: string
  kind: ToolKind
  icon: string
}
export interface ModelFound {
  maker: string
  model: string
  source: ModelSource
  count: number
  /** commits for a signed one, `path:line` for the others */
  samples: string[]
  strength: Strength
}
export type Maker = Look
/** A way of looking for the work with AI. Its name and what it means are ai.way.<key>. */
export interface Way {
  key: string
  icon: string
  strength: Strength
  gives: SampleKind
  /** the command that shows the same by hand */
  how: string
}
export interface WayFound {
  key: string
  count: number
  samples: string[]
}
export type LogKinds = Partial<Record<LogEvent, number>>
export type Stage = [name: string, state: StageState, phase: StagePhase, day: string]
/** The stages of one state file; `of` leaves out the skipped ones. */
export interface Road {
  path: string
  done: number
  of: number
  list: Stage[]
}
/** Tokens and price of the finished stages a log wrote down itself. */
export interface Spent {
  stages: number
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  /** in US dollars */
  cost: number
  models: { maker: string; model: string; cost: number }[]
}
/** What the documents say is there, looked up in the repo. */
export interface Claims {
  documents: number
  checked: number
  wrong: number
  list: { kind: ClaimKind; said: string; file: string; line: number }[]
}
/** A guess: nothing in a repo says how many tokens were used. The parts say what the two ends are made of. */
export interface Tokens {
  least: number
  most: number
  documents: number
  code: number
  asked: number
  helpers: number
  lines: number
}
export interface Person {
  name: string
  commits: number
  /** part of the commits that are no merges, 0 to 1; all shares add up to 1 */
  share: number
  added: number
  removed: number
  last: string
}
export interface Language {
  name: string
  lines: number
  files: number
  code: boolean
}
export type Day = [day: string, commits: number, added: number, removed: number, signed: number]
/** What a repo's git history says (codes/backend/app/modules/activity). */
export interface RepoActivity {
  state: 'ready'
  /** the fields the server could not make, each with the number of its line in the log */
  broken?: Record<string, string>
  /** when it was read; a branch counted on request has none */
  at?: string
  /** the folder the project lives in; empty: the whole repo */
  folder?: string
  /** commits after the lock date */
  later?: number
  lock?: Lock
  commits: number
  merges: number
  added: number
  removed: number
  signed: number
  streak: number
  branches: number
  tags: number
  days: Day[]
  /** commits by hour, Monday 0:00 first */
  hours: number[]
  kinds: Partial<Record<CommitKind, number>>
  peopleCount: number
  people: Person[]
  /** `kept`: still at that path in the checked commit */
  touched: [path: string, commits: number, kept: boolean][]
  last: string
  files: number
  given: number
  bytes: number
  lines: number
  fileKinds: Partial<Record<FileKind, number>>
  languages: Language[]
  tools: ToolUse[]
  models: ModelFound[]
  claims: Claims
  tokens: Tokens
  /** the repo's own log of the work with AI: entries, and how many of them a person asked */
  log: {
    entries: number
    asked: number
    helpers: number
    days: [day: string, entries: number, asked: number][]
    kinds: LogKinds
    events: [day: string, kinds: LogKinds][]
  }
  /** documents written with a method; `all`: the repo's own lines at the same commit */
  papers: { files: number; lines: number; bytes: number; all: number }
  /** one road per state file, the one that got furthest first */
  stages: Road[]
  /** boxes in the plans; the list has the plans with the most still open */
  boxes: { files: number; done: number; of: number; list: [path: string, done: number, of: number][] }
  spent: Spent
  /** where the work with AI was read; an empty branch: the checked commit */
  place: { branch: string; commit: string }
  ways: WayFound[]
  surest: Strength | ''
  /** commits that are not merges: the ones the counts below are of */
  written: number
  dayKinds: [day: string, kinds: Partial<Record<CommitKind, number>>][]
  /** changed lines by the kind of commit and the kind of file they went into */
  moves: [from: CommitKind, to: FileKind, lines: number][]
  sizes: Partial<Record<CommitSize, number>>
  habits: Record<Habit, number>
  /** the newest commits, the newest first */
  latest: LatestCommit[]
}
export type LatestCommit = [
  sha: string,
  at: string,
  kind: CommitKind,
  size: CommitSize,
  added: number,
  removed: number,
  files: number,
  signed: boolean,
]
export type ActivityEntry =
  RepoActivity | { state: Exclude<RepoState, 'ready'>; lock?: Lock } | { state: 'ready'; at: string; commits: 0; days?: never }
export interface Activity {
  tools: Tool[]
  makers: Record<string, Maker>
  ways: Way[]
  /** what the guess at tokens takes for one question, one helper and one line */
  guess: { charsPerToken: number; perQuestion: number; perHelper: number }
  /** the most changed lines a commit of each size has; null: no limit */
  sizes: [size: CommitSize, most: number | null][]
  minutes: number
  learners: Record<string, ActivityEntry>
}
