// One value of a row, drawn by the kind of its column.
import { Avatar } from '@/components/ui/avatar'
import { Meter } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { RepoLink } from '@/components/ui/repo-link'
import { TechIcons } from '@/components/ui/tech-icons'
import { BranchTag } from '@/components/ui/work-tags'
import { callout } from '@/lib/callout'
import type { Cell, ReportColumn, ReportRow } from '@/lib/dto'
import { linkTo } from '@/lib/host'
import { nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { columnIcon, hueOf, iconOf, optionIcon, toneClass } from '@/modules/reports/lib/looks'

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
function Period({ period }: { period: string }) {
  const { translate, date, month } = useWords()
  const [year, week] = period.split('-W')
  if (week && year) return translate('rep.week', { n: Number(week), year: Number(year) })
  return period.length === MONTH ? month(period) : date(period, 'dated')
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
      <i className={`dot ${hueOf(column, value)}`} />
      {label}
    </span>
  )
}

/** Of a long list the first few; the rest is counted, and named in the callout. */
const MOST = 3
/** What a repo is built with needs no names: its logos are known, and the callout says the rest. */
const STACK = 'stack'
function Choices({ column, values }: { column: ReportColumn; values: readonly string[] }) {
  const { translate, digits, site } = useWords()
  if (column.key === STACK)
    return <TechIcons marks={values.map(key => ({ key, name: column.labels[key] ?? key, icon: optionIcon(site, column, key) }))} />
  const shown = values.length > MOST + 1 ? values.slice(0, MOST) : values
  const rest = values.slice(shown.length)
  return (
    <span className="row-choices">
      {shown.map(one => (
        <span key={one}>
          <Choice column={column} value={one} />
        </span>
      ))}
      {rest.length > 0 && (
        <span
          className="row-more"
          {...callout({
            title: column.title || translate(`rep.col.${column.key}`),
            icon: columnIcon(column.key),
            note: rest.map(one => column.labels[one] ?? one).join(', '),
          })}
        >
          +{digits(rest.length)}
          <span className="sr">{rest.map(one => column.labels[one] ?? one).join(', ')}</span>
        </span>
      )}
    </span>
  )
}

function Amount({ value, isShare }: { value: number; isShare: boolean }) {
  const { full, num } = useWords()
  if (isShare)
    return (
      <span className="row-share">
        <Meter share={value / 100} />
        {num(value)}%
      </span>
    )
  return Number.isInteger(value) ? full(value) : num(value)
}

const isBlank = (value: ReportRow[string] | undefined): value is null | undefined | '' =>
  value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length)

interface ValueProps {
  column: ReportColumn
  row: ReportRow
  /** a column beside it says the module, so the name goes without */
  inModule?: boolean
}
export function Value({ column, row, inModule = false }: ValueProps) {
  const { clock, date, site } = useWords()
  const value = row[column.key]
  const repo = text(row.repo)
  if (isBlank(value)) return <span className="blank">–</span>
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
    return (
      <span data-counts={column.tells || undefined}>
        <Amount value={value} isShare={column.kind === 'percent'} />
      </span>
    )
  if (Array.isArray(value)) return <Choices column={column} values={value} />
  if (column.kind === 'choice') return <Choice column={column} value={value} />
  if (column.kind === 'moment') return clock(text(value), 'dated')
  if (column.kind === 'period') return <Period period={text(value)} />
  if (column.kind === 'day') return date(text(value), 'dated')
  return <span className="row-text">{text(value)}</span>
}
