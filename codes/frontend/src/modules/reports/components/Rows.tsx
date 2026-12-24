// The rows as a table: heads that sort, more rows as pages or as the reader scrolls, and what the numbers add up to.
import { Suspense, use, useEffect, useMemo, useRef, useState } from 'react'
import { LoneBone } from '@/components/ui/bones'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { askRows } from '@/lib/api'
import type { ReportColumn, ReportPage, ReportRow } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Value } from '@/modules/reports/components/Value'
import { columnIcon } from '@/modules/reports/lib/looks'
import { sharesOf } from '@/modules/reports/lib/shares'
import { nextSort } from '@/modules/reports/lib/query'
import type { View } from '@/modules/reports/lib/view'
import { measured } from '@/lib/measured'

const isNumber = (column: ReportColumn) => column.kind === 'number' || column.kind === 'percent'
/* whose row it is stays while the rest scrolls under it */
const looks = (column: ReportColumn) => `${isNumber(column) ? 'n' : ''} is-${column.key} ${column.key === 'learner' ? 'stays' : ''}`

const Lines = ({ rows, columns, from }: { rows: readonly ReportRow[]; columns: readonly ReportColumn[]; from: number }) => {
  const shares = useMemo(() => sharesOf(rows, columns), [rows, columns])
  const inModule = columns.some(column => column.key === 'module')
  return rows.map((row, index) => (
    <tr key={from + index}>
      {columns.map(column => (
        <td key={column.key} className={looks(column)} data-shares={column.tells || undefined} {...measured({ v: shares?.(row, column) })}>
          <Value column={column} row={row} inModule={inModule} />
        </td>
      ))}
    </tr>
  ))
}

/* The row that is coming, in the columns it will have. */
const Coming = ({ columns, count }: { columns: readonly ReportColumn[]; count: number }) =>
  Array.from({ length: count }, (_, index) => (
    <tr key={index} aria-hidden="true">
      {columns.map((column, place) => (
        <td key={column.key} className={looks(column)}>
          <LoneBone width={`${isNumber(column) ? 44 : 58 + ((index * 13 + place * 29) % 38)}%`} />
        </td>
      ))}
    </tr>
  ))

function Next({
  view,
  query,
  page,
  columns,
  per,
}: {
  view: View
  query: string
  page: number
  columns: readonly ReportColumn[]
  per: number
}) {
  const { lang } = useWords()
  const asked = new URLSearchParams(query)
  asked.set('page', String(page))
  const found = use(askRows(view.name, lang, asked.toString()))
  return <Lines rows={found?.rows ?? []} columns={columns} from={(page - 1) * per} />
}

const AHEAD = '200% 0px'
/** Stands after the last row and asks for more when it comes near. */
function More({ onNear }: { onNear: () => void }) {
  const mark = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!mark.current) return
    const near = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) onNear()
      },
      { rootMargin: AHEAD },
    )
    near.observe(mark.current)
    return () => {
      near.disconnect()
    }
  }, [onNear])
  return <div ref={mark} />
}

function Head({ column, sort, view }: { column: ReportColumn; sort: string; view: View }) {
  const { translate } = useWords()
  const down = sort === `-${column.key}`
  const sorted = down || sort === column.key
  return (
    <th scope="col" className={looks(column)} aria-sort={sorted ? (down ? 'descending' : 'ascending') : undefined}>
      <button
        type="button"
        data-testid={`reports-sort-${column.key}`}
        onClick={() => {
          view.set({ sort: nextSort(sort, column) })
        }}
      >
        <Icon name={columnIcon(column.key)} />
        {column.title || translate(`rep.col.${column.key}`)}
        <Icon name="down" className={`way ${sorted && !down ? 'up' : ''}`} />
      </button>
    </th>
  )
}

export function Rows({
  data,
  columns,
  view,
  query,
  endless,
}: {
  data: ReportPage
  columns: readonly ReportColumn[]
  view: View
  query: string
  endless: boolean
}) {
  const { translate, full, num } = useWords()
  const [pages, setPages] = useState(1)
  const last = Math.ceil(data.total / data.per)
  const [more] = useState(() => () => {
    setPages(now => now + 1)
  })
  const summed = columns.some(column => column.key in data.totals)
  return (
    <>
      <div className="scroll report-scroll" data-own={data.grouped ? undefined : ''}>
        <table className={`report-table ${data.grouped ? (view.query.get('split') ? 'crossed' : 'summed') : ''}`}>
          <caption className="sr">{translate(`rep.${view.name}`)}</caption>
          <thead>
            <tr>
              {columns.map(column => (
                <Head key={column.key} column={column} sort={data.sort} view={view} />
              ))}
            </tr>
          </thead>
          <tbody>
            <Lines rows={data.rows} columns={columns} from={(data.page - 1) * data.per} />
            {endless &&
              Array.from({ length: Math.min(pages, last) - 1 }, (_, index) => index + 2).map(page => (
                <Suspense key={page} fallback={<Coming columns={columns} count={Math.min(data.per, data.total - (page - 1) * data.per)} />}>
                  <Next view={view} query={query} page={page} columns={columns} per={data.per} />
                </Suspense>
              ))}
          </tbody>
          {summed && (
            <tfoot>
              <tr>
                {columns.map((column, index) => {
                  const total = data.totals[column.key]
                  return (
                    <td key={column.key} className={looks(column)} data-counts={column.tells || undefined}>
                      {total === undefined ? (
                        index === 0 && translate('total')
                      ) : (
                        <Rolling
                          text={
                            column.total === 'mean'
                              ? `${translate('rep.mean')} ${num(total)}${column.kind === 'percent' ? '%' : ''}`
                              : full(total)
                          }
                        />
                      )}
                    </td>
                  )
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {endless && pages < last && <More key={pages} onNear={more} />}
    </>
  )
}
