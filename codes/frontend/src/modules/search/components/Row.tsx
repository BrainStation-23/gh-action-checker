// One thing found. A page is a real link, so it opens in a new tab like any other.
import type { ReactNode } from 'react'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import type { Entry } from '@/modules/search/lib/entries'
import { piecesOf } from '@/modules/search/lib/match'

interface RowProps {
  entry: Entry
  id: string
  query: string
  active: boolean
  onReach: () => void
  onPick: () => void
  /** for what was opened before: takes it off the list */
  onForget: (() => void) | undefined
}
export function Row({ entry, id, query, active, onReach, onPick, onForget }: RowProps) {
  const { t, num } = useWords()
  const inside: ReactNode = (
    <>
      {entry.face ? (
        <Avatar {...entry.face} />
      ) : (
        <span className="well">
          <Icon name={entry.icon} />
        </span>
      )}
      <span className="found">
        <b>{piecesOf(entry.title, query).map((piece, at) => (piece.hit ? <mark key={at}>{piece.text}</mark> : piece.text))}</b>
        <small>{piecesOf(entry.note, query).map((piece, at) => (piece.hit ? <mark key={at}>{piece.text}</mark> : piece.text))}</small>
      </span>
      {entry.percent !== undefined && <em>{num(entry.percent)}%</em>}
      <kbd aria-hidden="true">↵</kbd>
    </>
  )
  const shared = {
    id,
    role: 'option',
    tabIndex: -1,
    'aria-selected': active,
    'data-group': entry.group === 'recent' ? undefined : entry.group,
    'data-testid': `search-row-${entry.key}`,
    onPointerMove: active ? undefined : onReach,
    onClick: onPick,
  }
  const row = entry.href ? (
    <Link href={entry.href} {...shared}>
      {inside}
    </Link>
  ) : (
    <button type="button" {...shared}>
      {inside}
    </button>
  )
  if (!onForget) return row
  return (
    <div className="opened" role="presentation">
      {row}
      <button
        type="button"
        className="forget"
        aria-label={t('seek.recent.forget', { name: entry.title })}
        data-testid={`search-forget-${entry.key}`}
        onClick={onForget}
      >
        <Icon name="close" />
      </button>
    </div>
  )
}
