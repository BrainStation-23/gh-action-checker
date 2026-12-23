// The rows as a board: a lane for each value of one choice, its first rows as cards.
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import type { ReportColumn, ReportLane, ReportPage, ReportRow } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Choice, Value } from '@/modules/reports/components/Value'
import { columnIcon, hueOf, toneClass } from '@/modules/reports/lib/looks'
import type { View } from '@/modules/reports/lib/view'

const LINES = 4

function Card({ row, columns }: { row: ReportRow; columns: readonly ReportColumn[] }) {
  const { t } = useWords()
  const lead = columns.find(column => column.kind === 'text' && row[column.key])
  const who = columns.find(column => column.key === 'learner')
  const rest = columns.filter(column => column !== lead && column !== who && row[column.key] !== null).slice(0, LINES)
  return (
    <li>
      {who && <Value column={who} row={row} />}
      {lead && <Value column={lead} row={row} />}
      <dl>
        {rest.map(column => (
          <div key={column.key}>
            <dt>
              <Icon name={columnIcon(column.key)} />
              {t(`rep.col.${column.key}`)}
            </dt>
            <dd>
              <Value column={column} row={row} />
            </dd>
          </div>
        ))}
      </dl>
    </li>
  )
}

function Lane({ lane, by, columns, view }: { lane: ReportLane; by: ReportColumn; columns: readonly ReportColumn[]; view: View }) {
  const { t, full } = useWords()
  return (
    <section className={`lane ${toneClass(by, lane.value)}`} style={{ '--b': hueOf(by, lane.value) }}>
      <h3>
        <i className="dot" />
        <span>
          {by.key === 'learner' ? (
            (by.labels[lane.value] ?? lane.value)
          ) : (
            <Choice column={{ ...by, tones: {}, key: 'lane' }} value={lane.value} />
          )}
        </span>
        <b>
          <Rolling text={full(lane.total)} />
        </b>
      </h3>
      <ul>
        {lane.rows.map((row, at) => (
          <Card key={at} row={row} columns={columns} />
        ))}
      </ul>
      {lane.total > lane.rows.length && (
        <Button
          look="quiet"
          icon="rows"
          data-testid={`reports-lane-${lane.value}`}
          onClick={() => {
            view.set({ [`is.${by.key}`]: lane.value, board: null })
          }}
        >
          <Rolling text={t('rep.lane.all', { n: lane.total })} />
        </Button>
      )}
    </section>
  )
}

export function Lanes({ data, columns, view }: { data: ReportPage; columns: readonly ReportColumn[]; view: View }) {
  const by = data.columns.find(column => column.key === view.query.get('board'))
  if (!by || !data.lanes) return null
  const rest = columns.filter(column => column !== by)
  return (
    <div className="lanes" tabIndex={0} role="group" aria-label={by.key}>
      {data.lanes.map(lane => (
        <Lane key={lane.value} lane={lane} by={by} columns={rest} view={view} />
      ))}
    </div>
  )
}
