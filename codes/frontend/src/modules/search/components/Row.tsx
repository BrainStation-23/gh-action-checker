// One thing found. A page is a real link, so it opens in a new tab like any other.
import { memo, type ReactNode } from 'react'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import type { Entry } from '@/modules/search/lib/entries'
import { piecesOf } from '@/modules/search/lib/match'

interface RowProps {
  entry: Entry
  id: string
  /** its place in the list */
  place: number
  /** what was asked for, to mark it in the texts */
  pattern: RegExp | null
  active: boolean
  onReach: (place: number) => void
  onPick: (entry: Entry) => void
  /** for what was opened before: takes it off the list */
  onForget: ((entry: Entry) => void) | undefined
}
/** Drawn again only when something of its own changed: pointing at one row leaves the others alone. */
export const Row = memo(function Row({ entry, id, place, pattern, active, onReach, onPick, onForget }: RowProps) {
  const { translate, num } = useWords()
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
        <b>{piecesOf(entry.title, pattern).map((piece, index) => (piece.hit ? <mark key={index}>{piece.text}</mark> : piece.text))}</b>
        {entry.note && (
          <small>
            {piecesOf(entry.note, pattern).map((piece, index) => (piece.hit ? <mark key={index}>{piece.text}</mark> : piece.text))}
          </small>
        )}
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
    onPointerMove: active
      ? undefined
      : () => {
          onReach(place)
        },
    onClick: () => {
      onPick(entry)
    },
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
        aria-label={translate('seek.recent.forget', { name: entry.title })}
        data-testid={`search-forget-${entry.key}`}
        onClick={() => {
          onForget(entry)
        }}
      >
        <Icon name="close" />
      </button>
    </div>
  )
})
