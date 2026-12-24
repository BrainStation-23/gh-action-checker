import type { Tool } from '@/lib/dto/activity'
import type { Look } from '@/lib/dto/site'
import type { FindingLevel, ModelSource, PartShare, ProofKind, Status, Tone, UseKind } from '@/lib/enums.generated'

/** One rule of a code scanner that found something, and the first places it did. */
export interface FoundRule {
  rule: string
  name: string
  level: FindingLevel
  status: Status
  count: number
  places: string[]
}
export interface Part {
  /** the name the rules know it by, when the page calls it something else */
  key?: string
  name?: string
  status: Status
  detail?: string
  /** the files it names are not in the repo */
  absent?: boolean
  errors?: number
  stack?: string
  path?: string
  passed?: number | null
  failed?: number | null
  skipped?: number | null
  coverage?: number | null
  /** passed, failed and skipped as the tool wrote them */
  counts?: string
  /** how far a part of the tests came: its install or its tests */
  step?: string
  seconds?: number | null
  command?: string
  rules?: FoundRule[]
}
export interface Check {
  status: Status
  detail: string
  absent?: boolean
  items: Part[]
}
export interface Mark {
  key: string
  status: Status
  share: number
  earned: number
  marks: number
  detail: string
  absent?: boolean
}
/** One technology in a repo and the first files that show it. */
export interface Built {
  key: string
  count: number
  files: string[]
  /** a database that only the tests use */
  tests?: boolean
}
/** What a repo is worked on with: the keys of its tools, its models and languages by name. */
export type Uses = Record<UseKind, string[]>
/** What shows a tool or a model best, and how often. */
export interface Shown {
  kind: ProofKind | ModelSource
  count: number
}
export interface TechAnswer {
  learners: Record<string, Built[]>
  tools: Tool[]
  /** who makes each model, by the model's name */
  models: Record<string, Look>
  /** by learner, then by the key of a tool or the name of a model */
  proofs: Record<string, Record<string, Shown>>
  uses: Record<string, Uses>
}
/** Up to when commits count. `later` is how many were made after it, once their repo has been read. */
export interface Lock {
  at: string
  passed: boolean
  later?: number
}
export interface Learner {
  id: string
  name: string
  project: string
  level: string
  track: string
  stacks: { stack: string; path: string }[]
  repo: string
  commit: string
  /** when that commit was made; empty until the repo has been read */
  made: string
  /** when this result last changed: a run checks again only what is new */
  updated: string
  branch: string
  /** the folder the project lives in; empty: the whole repo */
  folder: string
  passed: boolean
  needs: string[]
  should: string[]
  earned: number
  total: number
  percent: number
  band: string
  marks: Mark[]
  checks: Record<string, Check>
  quality_parts: Record<string, Part>
  /** their own date, or the module's */
  lock?: Lock
  /** put beside the saved results by lib/tech.ts */
  built?: Built[]
  uses?: Uses
  proofs?: Record<string, Shown>
}
export interface Item {
  key: string
  title: string
  short?: string
  check: string
  category: string
  marks: number
  only?: string[]
  except?: string[]
}
export interface Category {
  title: string
  required?: boolean
  tone?: Tone
  note?: string
}
export interface Band {
  min: number
  title: string
  tone?: Tone
}
export interface Rules {
  /** the percent of the marks needed to pass; 0 when only the required items decide */
  pass: number
  statuses: Record<Status, { title: string; mark: string }>
  categories: Record<string, Category>
  partial: PartShare
  items: Item[]
  bands: Band[]
}
export interface Module {
  key: string
  title: string
  week: string
  active: boolean
  projects: Record<string, string>
  levels: Record<string, string>
  scoring: Rules
  updated: string
  run: string
  lock?: Lock
  learners: Learner[]
  /** put beside the saved results by lib/tech.ts */
  tools?: Tool[]
  models?: Record<string, Look>
}
/** People handed in for it, and no run has checked it yet. */
export interface Waiting {
  key: string
  title: string
  week: string
  people: number
}
export interface Results {
  modules: Module[]
  waiting: Waiting[]
}
