// Rows against columns, each cell darker the more it holds: one ramp, one colour. It is a table, so it reads as one.
import type { ReactNode } from 'react'
import type { Axis } from '@/components/charts/types'

export interface HeatGridProps<Row extends string | number, Column extends string | number> {
  label: string
  rows: readonly Axis<Row>[]
  columns: readonly Axis<Column>[]
  value: (row: Row, column: Column) => number
  /** what a cell says: its row and column are said before it */
  says: (value: number) => string
  /** the number written in a cell; none when the cells are small */
  mark?: (value: number) => string
  /** what stands after a row, such as its total */
  end?: (row: Row) => ReactNode
  className?: string
}

const LEVELS = 5
/** 0 for nothing, then 1 to 5; the root keeps a few very busy cells from washing out the rest. */
const levelOf = (value: number, most: number) => (value > 0 ? Math.max(1, Math.ceil(Math.sqrt(value / most) * LEVELS)) : 0)

export function HeatGrid<Row extends string | number, Column extends string | number>(props: HeatGridProps<Row, Column>) {
  const { label, rows, columns, value, says, mark, end, className = '' } = props
  const most = Math.max(1, ...rows.flatMap(row => columns.map(column => value(row.key, column.key))))
  return (
    <div className="scroll">
      <table className={`heat ${className}`}>
        <caption className="sr">{label}</caption>
        <thead>
          <tr>
            <td />
            {columns.map(column => (
              <th key={column.key} scope="col">
                {column.label}
              </th>
            ))}
            {end && <td />}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              {columns.map(column => {
                const amount = value(row.key, column.key)
                return (
                  <td key={column.key}>
                    <i data-level={levelOf(amount, most)} data-tip={`${row.says}, ${column.says}: ${says(amount)}`}>
                      <span className={mark && amount ? '' : 'sr'}>{mark ? mark(amount) : says(amount)}</span>
                    </i>
                  </td>
                )
              })}
              {end && <td className="end">{end(row.key)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
