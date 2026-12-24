// The commit the marks are for, when it was made, and when the marks last changed.
import { Icon } from '@/components/ui/icon'
import { callout, type CalloutRow } from '@/lib/callout'
import type { Learner } from '@/lib/dto'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'

const SHORT = 7
const DAY = '2026-12-24'.length

export function LastCheck({ learner, href }: { learner: Learner; href: string }) {
  const { translate, when, clock, date } = useWords()
  const { id, commit, made, updated } = learner
  const rows: CalloutRow[] = [
    ...(made ? [{ label: translate('check.made'), value: clock(made), tells: 'date' as const }] : []),
    ...(updated ? [{ label: translate('check.updated'), value: when(updated) }] : []),
  ]
  const card = callout({ title: translate('place.commit'), note: commit, noteTells: 'commit', icon: 'commit', rows })
  return (
    <div className="last-check" {...card}>
      {commit && (
        <span>
          <Link href={href} data-testid={`results-commit-${id}`}>
            <Icon name="commit" />
            <span className="sr">{`${translate('place.commit')}: `}</span>
            <b data-tells="commit">{commit.slice(0, SHORT)}</b>
          </Link>
          {made && (
            <small>
              <span className="sr">{`${translate('check.made')}: `}</span>
              <span data-tells="date">{date(made.slice(0, DAY), 'short')}</span>
            </small>
          )}
        </span>
      )}
      {updated && (
        <small>
          <Icon name="sync" />
          <span className="sr">{`${translate('check.updated')}: `}</span>
          <span>{when(updated)}</span>
        </small>
      )}
    </div>
  )
}
