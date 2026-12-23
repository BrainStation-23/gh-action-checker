// One value of a row, drawn by the kind of its column.
import { Avatar } from '@/components/ui/avatar'
import { Meter } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { RepoLink } from '@/components/ui/repo-link'
import { BranchTag } from '@/components/ui/work-tags'
import type { Cell, ReportColumn, ReportRow } from '@/lib/dto'
import { linkTo } from '@/lib/host'
import { nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { hueOf, iconOf, toneClass } from '@/modules/reports/lib/looks'

const text = (value: Cell | undefined) => (typeof value === 'string' ? value : '')

function Learner({ id, label, repo, branch }: { id: string; label: string; repo: string; branch: string }) {
  const { name, code } = nameParts(label)
  return (
    <span className="row-person">
      <Link href={`/learner/${id}`} className="row-who" data-testid={`reports-learner-${id}`}>
        <Avatar name={label} repo={repo} size="sm" />
        <span>
          {name}
          {code && <small>{code}</small>}
        </span>
      </Link>
      {repo && <RepoLink learner={{ id, repo, branch, folder: '' }} from="reports" bare />}
    </span>
  )
}

const MONTH = 7
/** `2026-12-22`, `2026-W51` or `2026-12`. */
function Period({ of }: { of: string }) {
  const { t, date, month } = useWords()
  const [year, week] = of.split('-W')
  if (week && year) return t('rep.week', { n: Number(week), year: Number(year) })
  return of.length === MONTH ? month(of) : date(of, 'short')
}

export function Choice({ column, value }: { column: ReportColumn; value: string }) {
  const label = column.labels[value] ?? value
  const tone = toneClass(column, value)
  const icon = iconOf(column, value)
  if (tone)
    return (
      <span className={`chip ${tone}`}>
        {icon && <Icon name={icon} />}
        {label}
      </span>
    )
  if (icon)
    return (
      <span className="with-icon">
        <Icon name={icon} />
        {label}
      </span>
    )
  if (column.key !== 'kind' && column.key !== 'language') return label
  return (
    <span className="with-icon">
      <i className="dot" style={{ '--b': hueOf(column, value) }} />
      {label}
    </span>
  )
}

interface ValueProps {
  column: ReportColumn
  row: ReportRow
  /** a column beside it says the module, so the name goes without */
  inModule?: boolean
}
export function Value({ column, row, inModule = false }: ValueProps) {
  const { full, num, clock, date, site } = useWords()
  const value = row[column.key]
  const repo = text(row.repo)
  if (value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length))
    return <span className="blank">–</span>
  if (column.key === 'learner') {
    const label = column.labels[text(value)] ?? text(value)
    return (
      <Learner
        id={text(value)}
        label={inModule ? (label.split(' · ')[0] ?? label) : label}
        repo={repo || (column.repos[text(value)] ?? '')}
        branch={text(row.checked)}
      />
    )
  }
  if (column.key === 'checked') return <BranchTag name={text(value)} />
  if (column.key === 'sha')
    return (
      <Link href={linkTo(site.host, 'commit', repo, text(value))} data-testid="reports-commit">
        <code>{text(value).slice(0, 8)}</code>
      </Link>
    )
  if (column.key === 'repo')
    return (
      <Link href={linkTo(site.host, 'repo', repo)} data-testid="reports-repo">
        {repo}
      </Link>
    )
  if (typeof value === 'number')
    return column.kind === 'percent' ? (
      <span className="row-share">
        <Meter share={value / 100} />
        {num(value)}%
      </span>
    ) : Number.isInteger(value) ? (
      full(value)
    ) : (
      num(value)
    )
  if (column.kind === 'choice')
    return (
      <span className="row-choices">
        {(Array.isArray(value) ? value : [value]).map(one => (
          <span key={one}>
            <Choice column={column} value={one} />
          </span>
        ))}
      </span>
    )
  if (column.kind === 'moment') return clock(text(value))
  if (column.kind === 'period') return <Period of={text(value)} />
  if (column.kind === 'day') return date(text(value), 'short')
  return <span className="row-text">{text(value)}</span>
}
