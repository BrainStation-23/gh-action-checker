// Repos not read yet, or that could not be. While one is waiting the page asks again by itself.
import { useEffect } from 'react'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { checkSoon } from '@/lib/api'
import type { Activity, Learner } from '@/lib/dto'
import { nameParts } from '@/lib/results'
import { useWords } from '@/lib/words'
import { isWaiting } from '@/modules/activity/lib/activity'

const AGAIN_MS = 3000

export function Waiting({ activity, learners }: { activity: Activity; learners: readonly Learner[] }) {
  const { translate, list } = useWords()
  const names = (wanted: (learner: Learner) => boolean) => learners.filter(wanted).map(learner => nameParts(learner.name).name)
  const waiting = names(learner => isWaiting(activity.learners[learner.id]))
  const failed = names(learner => activity.learners[learner.id]?.state === 'failed')
  const busy = waiting.length > 0
  useEffect(() => {
    if (!busy) return
    const timer = window.setInterval(checkSoon, AGAIN_MS)
    return () => window.clearInterval(timer)
  }, [busy])
  if (!busy && !failed.length) return null
  return (
    <p className={`reading ${busy ? 'busy' : ''}`} role="status">
      <Icon name={busy ? 'sync' : 's-missing'} />
      {busy ? <Rolling text={translate('act.waiting', { n: waiting.length })} /> : translate('act.failed', { names: list(failed) })}
    </p>
  )
}
