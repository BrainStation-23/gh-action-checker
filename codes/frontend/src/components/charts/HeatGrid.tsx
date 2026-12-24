// Rows against columns, each cell warmer the more it holds, from sky to dawn. It is a table, so it reads as one.
import type { ReactNode } from 'react'
import type { Axis } from '@/components/charts/types'
import { Rolling } from '@/components/ui/rolling'
import { callout } from '@/lib/callout'
import { useShuffle } from '@/lib/shuffle'
import { useWidth } from '@/lib/width'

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
  /** what stands over a column, such as a bar of its total */
  over?: (column: Column) => ReactNode
  className?: string
}

const LEVELS = 5
/** 0 for nothing, then 1 to 5; the root keeps a few very busy cells from washing out the rest. */
const levelOf = (value: number, most: number) => (value > 0 ? Math.max(1, Math.ceil(Math.sqrt(value / most) * LEVELS)) : 0)

/* The room a written column head needs, what the row names and totals take, and the width under which the grid scrolls. */
const HEAD = 54
const SIDES = 270
const SCROLLS = 640
/** With more cells than this only whole rows move to a new place. */
const MOVING = 160
const everyHead = (width: number, columns: number) => (width < SCROLLS ? 1 : Math.max(1, Math.ceil((HEAD * columns) / (width - SIDES))))

/** Its cells find their new place when `columns` says there are other ones. */
const Line = ({ columns, moves, name, children }: { columns: string; moves: boolean; name: string; children: ReactNode }) => (
  <tr ref={useShuffle<HTMLTableRowElement>(columns, moves)} data-row={name}>
    {children}
  </tr>
)

export function HeatGrid<Row extends string | number, Column extends string | number>(props: HeatGridProps<Row, Column>) {
  const { label, rows, columns, value, says, mark, end, over, className = '' } = props
  const [watch, width] = useWidth<HTMLDivElement>()
  const every = mark ? everyHead(width, columns.length) : 1
  const most = Math.max(1, ...rows.flatMap(row => columns.map(column => value(row.key, column.key))))
  const across = columns.map(column => column.key).join()
  const moves = rows.length * columns.length <= MOVING
  const body = useShuffle<HTMLTableSectionElement>(rows.map(row => row.key).join())
  return (
    <div ref={watch} className="scroll">
      <table className={`heat ${className}`}>
        <caption className="sr">{label}</caption>
        <thead>
          {over && (
            <tr className="over">
              <td className="stays" />
              {columns.map(column => (
                <td key={column.key}>{over(column.key)}</td>
              ))}
              {end && <td />}
            </tr>
          )}
          <Line columns={across} moves={moves} name="head">
            <td className="stays" />
            {columns.map((column, index) => (
              <th key={column.key} scope="col" className={index % every ? 'unsaid' : ''} data-row={column.key}>
                {column.label}
              </th>
            ))}
            {end && <td />}
          </Line>
        </thead>
        <tbody ref={body}>
          {rows.map(row => (
            <Line key={row.key} columns={across} moves={moves} name={String(row.key)}>
              <th scope="row" className="stays">
                {row.label}
              </th>
              {columns.map(column => {
                const amount = value(row.key, column.key)
                return (
                  <td key={column.key} data-row={column.key}>
                    <i data-level={levelOf(amount, most)} {...callout({ title: row.says, note: column.says, value: says(amount) })}>
                      <span className={mark && amount ? '' : 'sr'}>{mark ? <Rolling text={mark(amount)} /> : says(amount)}</span>
                    </i>
                  </td>
                )
              })}
              {end && <td className="end">{end(row.key)}</td>}
            </Line>
          ))}
        </tbody>
      </table>
      {most > 1 && (
        <p key={rows.length} className="heat-scale" aria-hidden="true">
          {says(1)}
          <span>
            {Array.from({ length: LEVELS }, (_, index) => (
              <i key={index} data-level={index + 1} />
            ))}
          </span>
          {says(most)}
        </p>
      )}
    </div>
  )
}
