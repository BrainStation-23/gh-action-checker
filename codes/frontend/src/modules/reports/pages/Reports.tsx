// Every fact the app holds as reports: pick one, narrow it, read it as a table or a board, save it. The server does
// the work; the address holds what was asked.
import { use, useDeferredValue } from 'react'
import type { PageProps } from '@/app/routes'
import { ReportShape } from '@/components/shapes/reports'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { Quiet, Safe } from '@/components/ui/safe'
import { askRows, useMaybe } from '@/lib/api'
import { usePageParts, type PagePart } from '@/lib/dock'
import { useTitle } from '@/lib/dom'
import type { Module } from '@/lib/dto'
import { closed, REPORT_ICON } from '@/lib/enums'
import type { ReportName } from '@/lib/enums.generated'
import { FROM_HOST, reportsOf } from '@/lib/reports'
import { go, Link, useRoute } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Bar } from '@/modules/reports/components/Bar'
import { Bundle } from '@/modules/reports/components/Bundle'
import { Choices } from '@/modules/reports/components/digest/Choices'
import { Filters } from '@/modules/reports/components/Filters'
import { Glance } from '@/modules/reports/components/Glance'
import { Lanes } from '@/modules/reports/components/Lanes'
import { Pager } from '@/modules/reports/components/Pager'
import { Rows } from '@/modules/reports/components/Rows'
import { forServer, other, shownColumns } from '@/modules/reports/lib/query'
import { DIGESTS } from '@/modules/reports/lib/digest'
import { useView } from '@/modules/reports/lib/view'
import Digest from '@/modules/reports/pages/Digest'
import '@/styles/activity.css'
import '@/styles/reports.css'
import { PageHead } from '@/components/ui/page-head'

function Sets({ names, now }: { names: readonly ReportName[]; now: ReportName }) {
  const { t } = useWords()
  const { query } = useRoute()
  return (
    <nav className="seg report-sets" aria-label={t('rep.pick')}>
      {names.map(name => (
        <Link
          key={name}
          href={other(name, query)}
          aria-current={name === now ? 'page' : undefined}
          data-testid={`reports-set-${name}`}
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return
            event.preventDefault()
            go(other(name, query), { keepScroll: true })
          }}
        >
          <Icon name={REPORT_ICON[name]} />
          {t(`rep.${name}`)}
        </Link>
      ))}
    </nav>
  )
}

const NONE: readonly Module[] = []
function Report({ name }: { name: ReportName }) {
  const { t, lang } = useWords()
  const view = useView(name)
  const asked = forServer(view.query)
  const query = useDeferredValue(asked)
  /* both are asked for before either is waited for */
  const asking = askRows(name, lang, query)
  const results = useMaybe('results', lang)
  const data = use(asking)
  if (!data)
    return (
      <Empty icon="filter" title={t('rep.wrong')}>
        <Button
          icon="undo"
          data-testid="reports-reset"
          onClick={() => {
            go(`/reports/${name}`, { replace: true })
          }}
        >
          {t('clear')}
        </Button>
      </Empty>
    )
  const columns = data.grouped ?? shownColumns(data.columns, view.query)
  const endless = view.query.get('flow') === 'more'
  const unread = data.all === 0 && FROM_HOST.has(name)
  return (
    <div className="asked" data-stale={asked !== query || undefined} aria-busy={asked !== query}>
      {!unread && (
        <Safe id="glance" icon={REPORT_ICON[name]} title={t(`rep.${name}`)} look="line">
          <Glance data={data} view={view} />
        </Safe>
      )}
      <section className="panel report-panel">
        <Bar data={data} columns={columns} view={view} />
        <Filters data={data} view={view} known={results?.modules ?? NONE} />
        {data.total === 0 && (
          <Empty icon={unread ? 'fork' : 'search'} title={t(unread ? 'rep.unread' : 'rep.none')}>
            <p>{t(unread ? 'rep.unread.text' : 'rep.none.text')}</p>
          </Empty>
        )}
        {data.total > 0 &&
          (data.lanes ? (
            <Lanes data={data} columns={columns} view={view} />
          ) : (
            <>
              <Rows key={`${query}/${String(endless)}`} data={data} columns={columns} view={view} query={query} endless={endless} />
              <Pager data={data} view={view} endless={endless} />
            </>
          ))}
      </section>
    </div>
  )
}

const PARTS: readonly PagePart[] = [
  ['choices', 'report'],
  ['tables', 'table'],
  ['table', 'list'],
]
function Tables({ id }: PageProps) {
  const { t, site } = useWords()
  const names = reportsOf(site)
  const name = closed(names).or(id, 'learners')
  usePageParts('reports', PARTS)
  useTitle(`${t(`rep.${name}`)} · ${t('nav.report')} · ${t('app')}`)
  return (
    <main className="wrap reports" id="page" tabIndex={-1}>
      <PageHead icon="report" title={t('rep.title')} lede={t('rep.lede')}>
        <Quiet id="bundle">
          <Bundle key={name} names={names} now={name} />
        </Quiet>
      </PageHead>
      <div id="choices">
        <Safe id="choices" icon="report" title={t('dig.kind')}>
          <Choices />
        </Safe>
      </div>
      <h2 className="titled tables-title" id="tables">
        <span className="well">
          <Icon name="table" />
        </span>
        {t('dig.tables')}
      </h2>
      <Sets names={names} now={name} />
      <div id="table">
        <Safe id="report" icon={REPORT_ICON[name]} title={t(`rep.${name}`)} shape={<ReportShape />}>
          <Report key={name} name={name} />
        </Safe>
      </div>
    </main>
  )
}

export default function Reports({ id }: PageProps) {
  return DIGESTS.is(id) ? <Digest name={id} /> : <Tables id={id} />
}
