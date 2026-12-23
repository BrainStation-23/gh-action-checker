// Whether what is shown still moves, with the time until it is asked for again drawn as a ring.
import { Icon } from '@/components/ui/icon'
import { measured } from '@/lib/measured'
import { useWords } from '@/lib/words'

export function LiveMark({ moving, seconds, onAgain }: { moving: boolean; seconds: number; onAgain: () => void }) {
  const { translate } = useWords()
  return (
    <button
      type="button"
      className="live-mark"
      data-moving={moving || undefined}
      data-tip={moving ? translate('live.every', { n: seconds }) : translate('live.ended')}
      data-testid="run-live"
      onClick={onAgain}
    >
      <span className="live-sign" aria-hidden="true">
        <svg viewBox="0 0 28 28">
          <circle cx="14" cy="14" r="12.5" pathLength="1" />
          <circle cx="14" cy="14" r="12.5" pathLength="1" className="left runs-down" {...measured({ total: seconds })} />
        </svg>
        <span className="turning">
          <Icon name="sync" />
        </span>
      </span>
      <span>{translate(moving ? 'live' : 'live.look')}</span>
    </button>
  )
}
