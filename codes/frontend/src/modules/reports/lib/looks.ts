// What each report and each column looks like.
import { COMMIT_HUE, COMMIT_ICON, COMMIT_KINDS, PROOF_ICON, SIZE_ICON, SOURCE_ICON, STRENGTH_ICON } from '@/lib/enums'
import type { ExportFormat, ReportName } from '@/lib/enums.generated'
import type { ReportColumn, Site } from '@/lib/dto'
import { itemIcon, partIcon } from '@/lib/results'
import { documentIcon, eventIcon, moduleIcon, projectIcon, workflowIcon } from '@/lib/signs'

export const FORMAT_ICON: Readonly<Record<ExportFormat, string>> = {
  xlsx: 'sheet',
  pdf: 'print',
  md: 'md',
  csv: 'csv',
  json: 'json',
  html: 'html',
  docx: 'paper',
  tsv: 'table',
  yaml: 'b-yaml',
}

/** The splits worth a glance, the most telling first. */
export const SPLITS: Readonly<Record<ReportName, readonly string[]>> = {
  learners: ['band', 'stack', 'assistant'],
  checks: ['status', 'category', 'item'],
  commits: ['kind', 'size', 'learner'],
  days: ['weekday', 'learner'],
  languages: ['language', 'learner'],
  tools: ['tool', 'sure', 'proof', 'learner'],
  repos: ['license', 'learner'],
  runs: ['result', 'workflow', 'event', 'learner'],
  tech: ['stack', 'role', 'learner'],
  ai: ['sure', 'assistant', 'model', 'method'],
  models: ['named', 'sure', 'source', 'maker', 'learner'],
  parts: ['status', 'check', 'learner'],
  claims: ['claim', 'learner', 'file'],
}

/** Columns that stand in one list have different icons: the menus that add up, split and count, and the filters. */
const COLUMN_ICON: Readonly<Record<string, string>> = {
  learner: 'user',
  module: 'folder',
  repo: 'fork',
  project: 'folders',
  checked: 'branch',
  stack: 'cube',
  passed: 'passed',
  band: 'medal',
  percent: 'percent',
  earned: 'star',
  left: 'target',
  commits: 'commit',
  days: 'calendar',
  streak: 'fire',
  added: 'plus',
  removed: 'plusminus',
  files: 'files',
  lines: 'list',
  branches: 'branch',
  assistant: 'spark',
  method: 'it-aidlc',
  signed: 'audit',
  asked: 'chat',
  papers: 'papers',
  last: 'clock',
  item: 'tag',
  category: 'layers',
  status: 'flag',
  marks: 'sigma',
  detail: 'eye',
  at: 'clock',
  title: 'chat',
  kind: 'tag',
  size: 'gauge',
  ai: 'audit',
  tested: 'it-test',
  sha: 'hash',
  day: 'calendar',
  weekday: 'repeat',
  language: 'language',
  code: 'code',
  tool: 'terminal',
  role: 'layers',
  proof: 'badge',
  count: 'hash',
  since: 'calendar',
  sample: 'dir',
  runs: 'b-actions',
  green: 's-pass',
  minutes: 'timer',
  workflows: 'diagram',
  workflow: 'diagram',
  merged: 'merged',
  waiting: 'pull',
  issues: 'issue',
  stars: 'star',
  forks: 'copy',
  license: 'paper',
  result: 'flag',
  event: 'play',
  model: 'chip',
  named: 'tag',
  maker: 'design',
  source: 'search',
  share: 'percent',
  helpers: 'people',
  sure: 'shield',
  ways: 'search',
  hinted: 'bulb',
  approvals: 'badge',
  questions: 'question',
  staged: 'flag',
  stages: 'route',
  ticked: 's-pass',
  boxes: 'list',
  recorded: 'database',
  price: 'tag',
  place: 'branch',
  least: 'level-1',
  most: 'level-3',
  kept: 'book',
  missed: 'close',
  followed: 'rule',
  claims: 'target',
  wrong: 'issue',
  claim: 'target',
  said: 'chat',
  file: 'paper',
  line: 'hash',
  check: 'shield',
  part: 'rule',
  branch: 'branch',
  rows: 'rows',
  total: 'sigma',
  by_day: 'sun',
  by_week: 'range',
  by_month: 'calendar',
}
/** A column that stands for one value is named `<column>:<value>`. */
export const columnIcon = (key: string) => COLUMN_ICON[key.split(':')[0] ?? key] ?? 'tag'

const SERIES = 6
/** A value's own colour: a commit kind has one everywhere, the rest go by their place in the list. */
export function hueOf(column: ReportColumn, value: string): string {
  if (column.key === 'kind' && COMMIT_KINDS.is(value)) return COMMIT_HUE[value]
  if (toneClass(column, value)) return 'var(--tone)'
  const at = Object.keys(column.labels).indexOf(value)
  return at >= 0 && at < SERIES ? `var(--chart-${at + 1})` : 'var(--chart-rest)'
}

const SAID: Readonly<Record<string, string>> = { 'passed/yes': 'pass', 'tested/yes': 'pass', 'ai/yes': 'tone-blue' }
export function toneClass(column: ReportColumn, value: string): string {
  if (column.key === 'status') return value
  const tone = column.tones[value]
  return tone ? `tone-${tone}` : (SAID[`${column.key}/${value}`] ?? '')
}
/** The icon or picture the server gives a value. */
export const iconOf = (column: ReportColumn, value: string): string | undefined => column.icons[value]

/** The place of a project in its own module: a value is `<module>/<project>`, in the order the module has them. */
function placeOf(labels: ReportColumn['labels'], value: string): number {
  const module = `${value.split('/', 1)[0] ?? ''}/`
  return Object.keys(labels)
    .filter(one => one.startsWith(module))
    .indexOf(value)
}

type Sign = (value: string, site: Site, column: ReportColumn) => string | undefined
const outOf =
  (icons: Readonly<Record<string, string>>): Sign =>
  value =>
    icons[value]
const scored: Sign = (value, site) => itemIcon(site, value)

/** By column, for the values the server has no picture for: of `tested` and `ai` that is the no. */
const SIGNS: Readonly<Record<string, Sign>> = {
  module: moduleIcon,
  project: (value, _, { labels }) => projectIcon(placeOf(labels, value)),
  item: scored,
  check: scored,
  part: (value, site) => partIcon(site, value),
  kind: outOf(COMMIT_ICON),
  size: outOf(SIZE_ICON),
  tested: () => 's-na',
  ai: () => 'user',
  weekday: () => 'calendar',
  code: value => (value === 'yes' ? 'code' : 'file'),
  proof: outOf(PROOF_ICON),
  sure: outOf(STRENGTH_ICON),
  source: outOf(SOURCE_ICON),
  workflow: workflowIcon,
  event: eventIcon,
  file: documentIcon,
}
/** What a value looks like where it is picked. There is always something: at the least the icon of its column. */
export const optionIcon = (site: Site, column: ReportColumn, value: string): string =>
  iconOf(column, value) ?? SIGNS[column.key]?.(value, site, column) ?? columnIcon(column.key)
