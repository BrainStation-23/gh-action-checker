// Sync pulls the saved results and rebuilds them on the server, then this page reads the new data in place.
import { useCallback, useEffect, useState } from 'react'
import { refresh } from '@/lib/api'
import type { SyncState } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Button } from '@/components/ui/button'
import { say } from '@/components/ui/toast'

const POLL_MS = 1200
const PULL = 'Pull saved results'
const read = async (): Promise<SyncState> => {
  const answer = await fetch('/api/sync', { cache: 'no-store' })
  if (!answer.ok) throw new Error(String(answer.status))
  return (await answer.json()) as SyncState
}
const rest = () =>
  new Promise(done => {
    window.setTimeout(done, POLL_MS)
  })

export function Sync() {
  const { t } = useWords()
  const [state, setState] = useState<'none' | 'idle' | 'busy'>('none')

  const finish = useCallback(
    async (last: SyncState['last']) => {
      setState('idle')
      if (!last) return
      const pull = last.steps.find(step => step.name === PULL)
      const failed = last.steps.find(step => !step.ok && step !== pull)
      if (failed) {
        say(`${t('sync.stopped', { step: failed.name })} ${failed.tail.join(' ')}`)
        return
      }
      await refresh()
      say(pull?.ok === false ? `${t('sync.old')} ${pull.tail.join(' ')}` : t('sync.done'))
    },
    [t],
  )

  const follow = useCallback(async () => {
    setState('busy')
    try {
      let now = await read()
      while (now.running) {
        await rest()
        now = await read()
      }
      await finish(now.last)
    } catch {
      setState('idle')
      say(t('sync.lost'))
    }
  }, [finish, t])

  useEffect(() => {
    read().then(
      now => {
        if (now.running) void follow()
        else setState(one => (one === 'none' ? 'idle' : one))
      },
      () => {
        setState('none')
      },
    )
  }, [follow])

  const start = async () => {
    setState('busy')
    const answer = await fetch('/api/sync', { method: 'POST', headers: { 'X-Checker-Sync': '1' } }).catch(() => null)
    if (answer?.status === 202 || answer?.status === 409) {
      await follow()
      return
    }
    setState('idle')
    say(t('sync.refused'))
  }
  if (state === 'none') return null
  const busy = state === 'busy'
  return (
    <>
      <Button
        look="quiet"
        icon="sync"
        className={busy ? 'busy' : ''}
        disabled={busy}
        aria-label={t('sync.what')}
        data-tip={t(busy ? 'sync.busy' : 'sync.what')}
        data-testid="nav-sync"
        onClick={() => {
          void start()
        }}
      />
      {busy && <div className="sync-line" aria-hidden="true" />}
    </>
  )
}
