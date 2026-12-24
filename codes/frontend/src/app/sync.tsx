// Sync pulls the saved results and rebuilds them on the server, then this page reads the new data in place.
import { useCallback, useEffect, useRef, useState } from 'react'
import { refresh } from '@/lib/api'
import type { SyncState } from '@/lib/dto'
import { answerOf, readJson } from '@/lib/http'
import { useWords } from '@/lib/words'
import { say } from '@/components/ui/toast'

const POLL_MS = 1200
const PULL = 'Pull saved results'
const read = async (): Promise<SyncState> => {
  const answer = await answerOf('/api/sync')
  const state = answer?.status === 200 ? readJson(answer.data) : null
  if (!state) throw new Error(String(answer?.status))
  return state as SyncState
}
const rest = () =>
  new Promise(done => {
    window.setTimeout(done, POLL_MS)
  })

export interface SyncTurn {
  state: 'none' | 'idle' | 'busy'
  start: () => Promise<void>
}
/** `none` where the server does not offer it. */
export function useSync(): SyncTurn {
  const { translate } = useWords()
  const [state, setState] = useState<SyncTurn['state']>('none')

  const finish = useCallback(
    async (last: SyncState['last']) => {
      setState('idle')
      if (!last) return
      const pull = last.steps.find(step => step.name === PULL)
      const failed = last.steps.find(step => !step.ok && step !== pull)
      if (failed) {
        say(`${translate('sync.stopped', { step: failed.name })} ${failed.tail.join(' ')}`)
        return
      }
      await refresh()
      say(pull?.ok === false ? `${translate('sync.old')} ${pull.tail.join(' ')}` : translate('sync.done'))
    },
    [translate],
  )

  /* another language makes `follow` anew while the old one still asks */
  const isFollowing = useRef(false)
  const follow = useCallback(async () => {
    if (isFollowing.current) return
    isFollowing.current = true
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
      say(translate('sync.lost'))
    } finally {
      isFollowing.current = false
    }
  }, [finish, translate])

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
    const answer = await answerOf('/api/sync', { method: 'post' })
    if (answer?.status === 202 || answer?.status === 409) {
      await follow()
      return
    }
    setState('idle')
    say(translate('sync.refused'))
  }
  return { state, start }
}
