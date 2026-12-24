import type { Step } from '@/lib/range'
import type { ColumnKind, ColumnTotal, Tone, Veil } from '@/lib/enums.generated'

export type Cell = string | number | string[] | null
export type ReportRow = Record<string, Cell>
export interface ReportColumn {
  key: string
  kind: ColumnKind
  total: ColumnTotal
  /** what its values tell of a person, or nothing */
  tells: Veil | ''
  shown: boolean
  /** its head when the rows are added up and it stands for one value */
  title?: string
  labels: Record<string, string>
  icons: Record<string, string>
  tones: Record<string, Tone>
  /** the repo behind each value that is a person */
  repos: Record<string, string>
}
export type Counted = [value: string, count: number]
export interface ReportLane {
  value: string
  total: number
  totals: Record<string, number>
  rows: ReportRow[]
}
/** One page of a report (codes/backend/app/modules/reports/service.py). */
export interface ReportPage {
  columns: ReportColumn[]
  /** what the number of rows tells, or nothing */
  counts: Veil | ''
  when: string | null
  sort: string
  page: number
  per: number
  total: number
  all: number
  rows: ReportRow[]
  lanes: ReportLane[] | null
  facets: Record<string, Counted[]>
  /** the steps each number can be picked by, with the rows that stand there */
  scales: Record<string, Step[]>
  totals: Record<string, number>
  days: Counted[]
  /** the columns of rows that were added up, in place of the report's own */
  grouped: ReportColumn[] | null
  /** how many rows fit the filters before they were added up */
  found: number
}
