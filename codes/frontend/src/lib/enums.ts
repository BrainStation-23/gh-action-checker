// The closed lists as the pages use them: a guard for text from outside, and what each value looks like. The values come
// from enums.generated.ts, so one added in Python does not compile here until it has its icon and colour.
import {
  COMMIT_KIND,
  COMMIT_SIZE,
  FILE_KIND,
  HABIT,
  LANG,
  PROOF_KIND,
  RUN_RESULT,
  STRENGTH,
  type ClaimKind,
  type CommitKind,
  type CommitSize,
  type FileKind,
  type GrowthSign,
  type Habit,
  type LogEvent,
  type Milestone,
  type ModelSource,
  type PageSize,
  type ProofKind,
  type ReportName,
  type RunResult,
  type SitePart,
  type StageState,
  type Strength,
} from '@/lib/enums.generated'

export interface Closed<Value extends string> {
  values: readonly Value[]
  is: (value: unknown) => value is Value
  or: (value: unknown, fallback: Value) => Value
}

export function closed<const Value extends string>(values: readonly Value[]): Closed<Value> {
  const is = (value: unknown): value is Value => values.some(one => one === value)
  return { values, is, or: (value, fallback) => (is(value) ? value : fallback) }
}

export const LANGS = closed(LANG)
export const COMMIT_KINDS = closed(COMMIT_KIND)
export const FILE_KINDS = closed(FILE_KIND)
export const COMMIT_SIZES = closed(COMMIT_SIZE)
export const HABITS = closed(HABIT)
export const PROOF_KINDS = closed(PROOF_KIND)

/** A colour of the chart set, by its token in styles/tokens.css. */
export type Hue = `var(--${'chart-1' | 'chart-2' | 'chart-3' | 'chart-4' | 'chart-5' | 'chart-6' | 'chart-rest'})`

export const COMMIT_HUE: Readonly<Record<CommitKind, Hue>> = {
  feat: 'var(--chart-1)',
  test: 'var(--chart-2)',
  chore: 'var(--chart-3)',
  docs: 'var(--chart-4)',
  fix: 'var(--chart-5)',
  refactor: 'var(--chart-6)',
  other: 'var(--chart-rest)',
}
export const COMMIT_ICON: Readonly<Record<CommitKind, string>> = {
  feat: 'spark',
  test: 'it-test',
  chore: 'setting',
  docs: 'paper',
  fix: 'bug',
  refactor: 'repeat',
  other: 'tag',
}
/** More bars for more of it; what is past the third bar is a pile. */
export const SIZE_ICON: Readonly<Record<CommitSize, string>> = {
  tiny: 'commit',
  small: 'level-1',
  medium: 'level-2',
  large: 'level-3',
  huge: 'layers',
}
export const PAGE_ICON: Readonly<Record<PageSize, string>> = { '10': 'level-1', '25': 'level-2', '50': 'level-3', '100': 'layers' }
export const FILE_HUE: Readonly<Record<FileKind, Hue>> = {
  code: 'var(--chart-1)',
  test: 'var(--chart-2)',
  config: 'var(--chart-3)',
  docs: 'var(--chart-4)',
  other: 'var(--chart-rest)',
}
export const FILE_ICON: Readonly<Record<FileKind, string>> = {
  code: 'code',
  test: 'it-test',
  config: 'setting',
  docs: 'paper',
  other: 'file',
}
export const PROOF_ICON: Readonly<Record<ProofKind, string>> = {
  signed: 'commit',
  log: 'chat',
  setup: 'sliders',
  files: 'folder',
  named: 'search',
  hint: 's-partial',
}
export const STRENGTHS = closed(STRENGTH)
/** What is sure is warm, what is likely is cool, a hint has no colour of its own. */
export const STRENGTH_HUE: Readonly<Record<Strength, string>> = {
  sure: 'var(--dawn)',
  likely: 'var(--tile-sky)',
  hint: 'var(--chart-rest)',
}
export const STRENGTH_ICON: Readonly<Record<Strength, string>> = { sure: 'shield', likely: 'gauge', hint: 'bulb' }
export const EVENT_HUE: Readonly<Record<LogEvent, string>> = {
  prompt: 'var(--dawn)',
  answer: 'var(--tile-violet)',
  approval: 'var(--chart-4)',
  sent_back: 'var(--chart-3)',
  question: 'var(--tile-sky)',
  step: 'var(--chart-rest)',
  helper: 'var(--chart-rest)',
  paper: 'var(--chart-rest)',
  check: 'var(--chart-rest)',
  stage: 'var(--chart-rest)',
  other: 'var(--chart-rest)',
}
export const STATE_ICON: Readonly<Record<StageState, string>> = {
  done: 'passed',
  doing: 'play',
  waiting: 'clock',
  open: 'flag',
  skipped: 's-na',
}
export const HABIT_HUE: Readonly<Record<Habit, Hue>> = {
  typed: 'var(--chart-1)',
  small: 'var(--chart-2)',
  tested: 'var(--chart-3)',
  written: 'var(--chart-4)',
}
export const PART_ICON: Readonly<Record<SitePart, string>> = {
  files: 'results',
  pages: 'file',
  history: 'commit',
  code_host: 'fork',
  store: 'database',
  log: 'txt',
  disk: 'server',
  git: 'branch',
}
export const GROWTH_LOOK: Readonly<Record<GrowthSign, readonly [icon: string, hue: Hue]>> = {
  steps: ['layers', 'var(--chart-1)'],
  small: ['commit', 'var(--chart-3)'],
  days: ['calendar', 'var(--chart-6)'],
  docs: ['paper', 'var(--chart-4)'],
  tests: ['it-test', 'var(--chart-2)'],
  kept: ['box', 'var(--chart-5)'],
}
export const MILESTONE_LOOK: Readonly<Record<Milestone, readonly [icon: string, hue: Hue]>> = {
  readme: ['book', 'var(--chart-4)'],
  aidlc: ['it-aidlc', 'var(--chart-6)'],
  code: ['code', 'var(--chart-1)'],
  test: ['it-test', 'var(--chart-2)'],
  api: ['api', 'var(--chart-5)'],
  linter: ['it-lint', 'var(--chart-3)'],
  docker: ['it-docker', 'var(--chart-4)'],
  ci: ['play', 'var(--chart-6)'],
}
export const RUN_RESULTS = closed(RUN_RESULT)
export const RUN_HUE: Readonly<Record<RunResult, string>> = {
  passed: 'var(--green)',
  failed: 'var(--red)',
  stopped: 'var(--grey)',
  running: 'var(--blue)',
}
export const RUN_ICON: Readonly<Record<RunResult, string>> = { passed: 's-pass', failed: 's-fail', stopped: 'pause', running: 'play' }
export const REPORT_ICON: Readonly<Record<ReportName, string>> = {
  learners: 'people',
  checks: 'passed',
  commits: 'commit',
  days: 'calendar',
  languages: 'language',
  tools: 'terminal',
  repos: 'fork',
  runs: 'play',
  tech: 'cube',
  ai: 'spark',
  models: 'chip',
  parts: 'rule',
  claims: 'target',
}
export const SOURCE_ICON: Readonly<Record<ModelSource, string>> = { signed: 'commit', log: 'chat', setup: 'sliders', mention: 'files' }
export const CLAIM_ICON: Readonly<Record<ClaimKind, string>> = { link: 'link', path: 'folder', command: 'terminal' }
