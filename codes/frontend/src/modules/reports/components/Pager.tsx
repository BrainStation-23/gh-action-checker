// Where the reader is in the rows, how many come at once, and whether they come as pages or as the page scrolls.
import { Button } from '@/components/ui/button'
import { Rolling } from '@/components/ui/rolling'
import { Segments } from '@/components/ui/segments'
import { Select } from '@/components/ui/select'
import type { ReportPage } from '@/lib/dto'
import { PAGE_ICON } from '@/lib/enums'
import { PAGE_SIZE } from '@/lib/enums.generated'
import { useWords } from '@/lib/words'
import type { View } from '@/modules/reports/lib/view'

/** 1 … 4 5 6 … 12: the ends, and the pages beside this one. A gap is 0. */
function near(page: number, last: number): number[] {
  const kept = Array.from({ length: last }, (_, at) => at + 1).filter(one => one === 1 || one === last || Math.abs(one - page) <= 1)
  return kept.flatMap((one, at) => (at > 0 && one - (kept[at - 1] ?? one) > 1 ? [0, one] : [one]))
}

export function Pager({ data, view, endless }: { data: ReportPage; view: View; endless: boolean }) {
  const { t, digits, full } = useWords()
  const last = Math.max(1, Math.ceil(data.total / data.per))
  const open = (page: number) => {
    view.set({ page: page > 1 ? String(page) : null })
  }
  const from = (data.page - 1) * data.per + 1
  return (
    <nav className="turner" aria-label={t('rep.pages')}>
      <p role="status">
        <Rolling
          text={
            endless
              ? t('rep.n', { n: data.total })
              : t('rep.where', { a: full(from), b: full(Math.min(data.total, from + data.per - 1)), n: data.total })
          }
        />
      </p>
      {!endless && last > 1 && (
        <div className="page-list">
          <Button
            look="quiet"
            icon="prev"
            aria-label={t('rep.prev')}
            disabled={data.page <= 1}
            data-testid="reports-prev"
            onClick={() => {
              open(data.page - 1)
            }}
          />
          {near(data.page, last).map((page, at) =>
            page ? (
              <button
                key={page}
                type="button"
                aria-current={page === data.page ? 'page' : undefined}
                aria-label={t('rep.page', { page })}
                data-testid={`reports-page-${page}`}
                onClick={() => {
                  open(page)
                }}
              >
                {digits(page)}
              </button>
            ) : (
              <span key={`gap-${at}`}>…</span>
            ),
          )}
          <Button
            look="quiet"
            icon="next"
            aria-label={t('rep.next')}
            disabled={data.page >= last}
            data-testid="reports-next"
            onClick={() => {
              open(data.page + 1)
            }}
          />
        </div>
      )}
      <Select
        label={t('rep.per')}
        icon="rows"
        value={[String(data.per)]}
        text={t('rep.per.n', { count: data.per })}
        testid="reports-per"
        options={PAGE_SIZE.map(size => ({ value: size, label: digits(size), icon: PAGE_ICON[size] }))}
        onPick={([per]) => {
          view.set({ per: per ?? null })
        }}
      />
      <Segments
        label={t('rep.flow')}
        testid="reports-flow"
        value={endless ? 'more' : 'pages'}
        options={[
          { value: 'pages', label: t('rep.flow.pages'), icon: 'pages' },
          { value: 'more', label: t('rep.flow.more'), icon: 'infinity' },
        ]}
        onPick={flow => {
          view.set({ flow: flow === 'more' ? flow : null })
        }}
      />
    </nav>
  )
}
