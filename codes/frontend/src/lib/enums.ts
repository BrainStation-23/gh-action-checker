// The closed lists as the pages use them: a guard for text from outside, and what each value looks like. The values come
// from enums.generated.ts, so one added in Python does not compile here until it has its icon and colour.
import { COMMIT_KIND, FILE_KIND, LANG, PROOF_KIND, type CommitKind, type FileKind, type ProofKind } from '@/lib/enums.generated'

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
export const PROOF_KINDS = closed(PROOF_KIND)

/** A colour of the chart set, by its token in styles/tokens.css. */
export type Hue = `var(--${'chart-1' | 'chart-2' | 'chart-3' | 'chart-4' | 'chart-5' | 'chart-6' | 'chart-rest'})`

export const COMMIT_HUE: Readonly<Record<CommitKind, Hue>> = {
  feat: 'var(--chart-1)',
  fix: 'var(--chart-6)',
  test: 'var(--chart-3)',
  docs: 'var(--chart-2)',
  refactor: 'var(--chart-5)',
  chore: 'var(--chart-4)',
  other: 'var(--chart-rest)',
}
export const FILE_HUE: Readonly<Record<FileKind, Hue>> = {
  code: 'var(--chart-1)',
  test: 'var(--chart-3)',
  docs: 'var(--chart-2)',
  config: 'var(--chart-4)',
  other: 'var(--chart-rest)',
}
export const PROOF_ICON: Readonly<Record<ProofKind, string>> = { signed: 'commit', setup: 'sliders', files: 'folder', hint: 's-partial' }
