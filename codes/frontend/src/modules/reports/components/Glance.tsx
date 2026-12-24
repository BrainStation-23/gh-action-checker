// The rows at a glance: what they add up to, when they fell, and how they split. Every bar is a filter too.
import { DayBrush } from '@/components/charts/DayBrush'
import { Fact } from '@/components/charts/Fact'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import type { ReportColumn, ReportPage } from '@/lib/dto'
import { wanting } from '@/lib/filters'
import { measured } from '@/lib/measured'
import { nameParts } from '@/lib/results'
import { useShuffle } from '@/lib/shuffle'
import { useWords } from '@/lib/words'
import { columnIcon, hueOf, optionIcon, SPLITS, toneClass } from '@/modules/reports/lib/looks'
import type { View } from '@/modules/reports/lib/view'

const FACTS = 4
const BARS = 7
/** so few rows are drawn larger */
const FEW = 4

function Split({ column, data, view }: { column: ReportColumn; data: ReportPage; view: View }) {
  const { translate, full, site } = useWords()
  const picked = view.picked(column.key)
  const counts = [...(data.facets[column.key] ?? [])]
  const top = counts.length > BARS ? counts.toSorted((one, two) => two[1] - one[1]).slice(0, BARS) : counts
  const box = useShuffle<HTMLUListElement>(top.map(([value]) => value).join())
  const most = Math.max(1, ...top.map(([, count]) => count))
  const same = column.key === 'learner' || column.key === 'item' || column.key === 'weekday' || column.key === 'size'
  return (
    <section className="split" data-few={top.length <= FEW || undefined}>
      <h2 className="with-icon">
        <Icon name={columnIcon(column.key)} />
        {translate(`rep.col.${column.key}`)}
      </h2>
      <ul ref={box}>
        {top.map(([value, count], index) => {
          const chosen = picked.includes(value)
          return (
            <li key={value} data-row={value} className={toneClass(column, value)}>
              <button
                type="button"
                aria-pressed={chosen}
                data-off={(picked.length > 0 && !chosen) || undefined}
                data-testid={`reports-split-${column.key}-${value}`}
                className={same ? 'hue-chart-1' : hueOf(column, value)}
                {...measured({ v: count / most, i: index })}
                onClick={() => {
                  view.pick(column.key, wanting(picked, value))
                }}
              >
                <span className="split-name">
                  {column.key === 'learner' ? (
                    <Avatar name={column.labels[value] ?? value} repo={column.repos[value] ?? ''} size="sm" />
                  ) : (
                    <Icon name={optionIcon(site, column, value)} />
                  )}
                  <span>{column.key === 'learner' ? nameParts(column.labels[value] ?? value).name : (column.labels[value] ?? value)}</span>
                </span>
                <i aria-hidden="true" />
                <b>
                  <Rolling text={full(count)} />
                </b>
              </button>
            </li>
          )
        })}
      </ul>
      {counts.length > top.length && <p className="split-more">{translate('rep.split.more', { n: counts.length - top.length })}</p>}
    </section>
  )
}

export function Glance({ data, view }: { data: ReportPage; view: View }) {
  const { translate, full, num, short } = useWords()
  const sums = [...data.columns, ...(data.grouped ?? []).filter(column => column.key === 'total')]
    .filter(column => column.key in data.totals)
    .slice(0, FACTS)
  const splits = SPLITS[view.name]
    .flatMap(key => data.columns.find(column => column.key === key) ?? [])
    .filter(column => (data.facets[column.key]?.length ?? 0) > 0)
  return (
    <>
      <ul className="facts">
        <Fact
          icon="rows"
          label={translate('rep.rows')}
          value={full(data.found)}
          note={translate('rep.of', { n: data.all })}
          {...(data.counts && { counts: data.counts, noteTells: data.counts })}
          hue="hue-chart-1"
          {...(data.found < data.all ? { share: data.found / data.all } : {})}
        />
        {sums.map((column, index) => {
          const total = data.totals[column.key] ?? 0
          const mean = column.total === 'mean'
          const isShare = mean && column.kind === 'percent'
          return (
            <Fact
              key={column.key}
              icon={columnIcon(column.key)}
              label={translate(`rep.col.${column.key}`)}
              value={isShare ? `${num(total)}%` : total < 10_000 ? full(total) : short(total)}
              note={translate(mean ? 'rep.mean.note' : 'rep.sum.note')}
              hue={`hue-chart-${index + 2}`}
              {...(column.tells && { counts: column.tells })}
              {...(isShare ? { share: total / 100 } : {})}
            />
          )
        })}
      </ul>
      <div className="glance" data-counts={data.counts || undefined} {...measured({ n: splits.length })}>
        {data.when && data.days.length > 1 && (
          <section className="split over-days">
            <h2 className="with-icon">
              <Icon name="calendar" />
              {translate(`rep.col.${data.when}`)}
              <small>{translate('rep.days.hint')}</small>
            </h2>
            <DayBrush
              days={data.days}
              from={view.query.get('from') ?? ''}
              to={view.query.get('to') ?? ''}
              label={translate(`rep.col.${data.when}`)}
              onPick={(first, last) => {
                view.set({ from: `${first}T00:00`, to: `${last}T23:59` })
              }}
            />
          </section>
        )}
        {splits.map(column => (
          <Split key={column.key} column={column} data={data} view={view} />
        ))}
      </div>
    </>
  )
}
