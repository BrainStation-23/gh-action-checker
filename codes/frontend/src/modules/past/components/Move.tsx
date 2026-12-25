// The small parts both views are made of: how far a total moved, and the signs of what had changed.
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import type { ShiftCause } from '@/lib/enums.generated'
import { measured } from '@/lib/measured'
import { useWords } from '@/lib/words'
import { CAUSE_HUE, CAUSE_ICON, knownOf, stepOf, wayOf, wayOfStep, type Known } from '@/modules/past/lib/causes'

const WHOLE = 100

/** `+5`, `−2.7`; what did not move has a sign of its own. */
export function Step({ step }: { step: number }) {
  const { num } = useWords()
  const way = wayOfStep(step)
  return (
    <em className="why-step" data-way={way}>
      {way === 'same' ? '=' : `${step > 0 ? '+' : '−'}${num(Math.abs(step))}`}
    </em>
  )
}

export function Move({ before, after }: { before: number | null; after: number }) {
  const { num } = useWords()
  const from = before ?? 0
  const [low, high] = [Math.min(from, after), Math.max(from, after)]
  return (
    <span className="why-move" data-way={wayOf({ before, after })}>
      <span className="why-track" aria-hidden="true">
        <i {...measured({ at: low / WHOLE, v: (high - low) / WHOLE })} />
        <u {...measured({ at: after / WHOLE })} />
      </span>
      <span className="why-figures">
        {before !== null && (
          <>
            <small>{num(before)}%</small>
            <Icon name="next" />
          </>
        )}
        <b>{num(after)}%</b>
      </span>
      {before === null ? <span /> : <Step step={stepOf({ before, after })} />}
    </span>
  )
}

export function Cause({ cause, count, bare = false }: { cause: Known; count?: number; bare?: boolean }) {
  const { translate, digits } = useWords()
  const title = translate(`why.cause.${cause}`)
  return (
    <span
      className={`chip why-cause ${CAUSE_HUE[cause]}`}
      data-bare={bare || undefined}
      {...callout({ title, note: translate(`why.says.${cause}`), icon: CAUSE_ICON[cause] })}
    >
      <Icon name={CAUSE_ICON[cause]} />
      {bare ? <span className="sr">{title}</span> : title}
      {count !== undefined && <b>{digits(count)}</b>}
    </span>
  )
}

export const Causes = ({ causes, bare = false }: { causes: readonly ShiftCause[]; bare?: boolean }) => (
  <span className="why-causes">
    {knownOf(causes).map(cause => (
      <Cause key={cause} cause={cause} bare={bare} />
    ))}
  </span>
)

/** What stands here while there is no history to show. */
export function NoHistory({ failed }: { failed: boolean }) {
  const { translate } = useWords()
  return (
    <p className={`reading ${failed ? '' : 'busy'}`}>
      <Icon name={failed ? 'info' : 'sync'} />
      {translate(failed ? 'why.failed' : 'why.waiting')}
    </p>
  )
}
