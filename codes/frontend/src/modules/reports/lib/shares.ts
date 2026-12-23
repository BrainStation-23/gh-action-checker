// How large each number of an added-up table is beside the largest it is compared with, so the table reads as a chart.
import type { CSSProperties } from 'react'
import type { ReportColumn, ReportRow } from '@/lib/dto'

const isCrossed = (column: ReportColumn) => column.key.includes(':')
const isSum = (column: ReportColumn) => column.kind === 'number'
const ofRow = (row: ReportRow, column: ReportColumn): number => {
  const value = row[column.key]
  return typeof value === 'number' ? value : 0
}
const mostOf = (rows: readonly ReportRow[], columns: readonly ReportColumn[]) =>
  Math.max(1, ...rows.flatMap(row => columns.map(column => ofRow(row, column))))

/** Nothing for rows as they were read: only an added-up table begins with the thing its rows stand for. */
export function sharesOf(rows: readonly ReportRow[], columns: readonly ReportColumn[]) {
  const crossed = columns.filter(isCrossed)
  if (!crossed.length && !columns.some(column => column.key === 'rows')) return null
  const together = mostOf(rows, crossed)
  const alone = new Map(columns.filter(isSum).map(column => [column.key, mostOf(rows, [column])]))
  return (row: ReportRow, column: ReportColumn): CSSProperties | undefined =>
    isSum(column) ? { '--v': ofRow(row, column) / (isCrossed(column) ? together : (alone.get(column.key) ?? 1)) } : undefined
}
