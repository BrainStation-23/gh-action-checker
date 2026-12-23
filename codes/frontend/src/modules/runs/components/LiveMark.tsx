// Whether what is shown still moves, with the time until it is asked for again drawn as a ring.
import { Icon } from '@/components/ui/icon'
import { useWords } from '@/lib/words'

export function LiveMark({ moving, seconds, onAgain }: { moving: boolean; seconds: number; onAgain: () => void }) {
  const { t } = useWords()
  return (
    <button
      type="button"
      className="live-mark"
      data-moving={moving || undefined}
      data-tip={moving ? t('live.every', { n: seconds }) : t('live.ended')}
      data-testid="run-live"
      onClick={onAgain}
    >
      {moving ? (
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="8" pathLength="1" />
          <circle cx="10" cy="10" r="8" pathLength="1" className="left" style={{ animationDuration: `${seconds}s` }} />
        </svg>
      ) : (
        <Icon name="sync" />
      )}
      <span>{t(moving ? 'live' : 'live.look')}</span>
    </button>
  )
}
