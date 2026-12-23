// The runs of a repo while they go on (codes/backend/app/modules/host/runs.py). What is still moving is asked for again
// after the time the server gives, only while the page is on screen; what has ended is asked for once.
import { useWords } from '@/lib/words'
import { useCallback, useEffect, useState } from 'react'
import { once, wonder } from '@/lib/api'
import { keepFew } from '@/lib/few'
import type { JobLog, NewestRuns, OneRun, Run, Told } from '@/lib/dto'
import type { RunResult } from '@/lib/enums.generated'

/** The name the server gives the checker's own repo. */
export const CHECKER = 'checker'
/** The job of .github/workflows/check-all.yml that saves the marks. Once it passed the check did its work: the run is red
 *  whenever any learner lost any mark. */
const SAVES_MARKS = 'scoreboard'
export const didSave = ({ jobs = [] }: OneRun): boolean => jobs.some(job => job.name === SAVES_MARKS && job.result === 'passed')

export interface Live<Data> {
  data: Data | undefined
  /** why the last look brought nothing; what was known before stays */
  error: Error | undefined
  /** asked again on its own while true */
  moving: boolean
  /** the answer to `again` is on its way */
  asking: boolean
  again: () => void
}

/** The last answer under each address: a page opened again shows it while it asks anew. */
const kept = new Map<string, Told>()
const MOST = 60

async function read<Data extends Told>(path: string, keeps: boolean): Promise<Data> {
  const data = await once<Data>(`/api/runs/${path}`, () => read(path, keeps).then(nothing, nothing))
  if (keeps) keepFew(kept, path, data, MOST)
  return data
}
const nothing = () => undefined

function useLive<Data extends Told>(path: string, isMoving: (data: Data) => boolean, keeps = false): Live<Data> {
  const [state, setState] = useState<{ path: string; turn: number; data?: Data | undefined; error?: Error }>({ path: '', turn: 0 })
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (!path) return undefined
    const stop = new AbortController()
    let timer = 0
    let due = false
    let last: Data | undefined
    const run = async () => {
      due = false
      const found = await read<Data>(path, keeps).then(
        data => ({ data }),
        (error: unknown) => ({ error: error instanceof Error ? error : new Error(String(error)) }),
      )
      if (stop.signal.aborted) return
      if ('data' in found) last = found.data
      else wonder(found.error)
      setState({ path, turn, data: last, ...found })
      if (last && last.says !== 'sign_in' && isMoving(last)) timer = window.setTimeout(next, last.again * 1000)
    }
    const next = () => {
      due = document.hidden
      if (!due) void run()
    }
    document.addEventListener(
      'visibilitychange',
      () => {
        if (due && !document.hidden) void run()
      },
      { signal: stop.signal },
    )
    void run()
    return () => {
      stop.abort()
      window.clearTimeout(timer)
    }
  }, [path, isMoving, keeps, turn])
  const again = useCallback(() => {
    setTurn(now => now + 1)
  }, [])
  const here = state.path === path ? state : undefined
  const data = here?.data ?? (kept.get(path) as Data | undefined)
  return { data, error: here?.error, moving: data ? isMoving(data) : false, asking: here?.turn !== turn, again }
}

const goesOn = (run: Run | undefined) => run?.result === 'running'
const someGoOn = (data: NewestRuns) => data.runs?.some(goesOn) ?? false
const thisGoesOn = (data: OneRun) => goesOn(data.run)
const never = () => false
const always = () => true

export const useNewestRuns = (id: string) => useLive<NewestRuns>(id && encodeURIComponent(id), someGoOn, true)
/** The runs of a repo as last heard, for what stands beside the page that asked. */
export const newestRuns = (id: string) => (kept.get(encodeURIComponent(id)) as NewestRuns | undefined)?.runs
export const useOneRun = (id: string, run: string) => useLive<OneRun>(id && run && `${encodeURIComponent(id)}/${run}`, thisGoesOn, true)
export const useJobLog = (id: string, job: number, moving: boolean) =>
  useLive<JobLog>(id && job ? `${encodeURIComponent(id)}/jobs/${job}/log` : '', moving ? always : never)

export const RESULT_CLASS: Readonly<Record<RunResult, string>> = { passed: 'pass', failed: 'fail', stopped: 'na', running: 'tone-blue' }

/** What set a run off, in words; one without words of its own keeps its name. */
export function useEventName(): (event: string) => string {
  const { translate, has } = useWords()
  return event => (has(`news.event.${event}`) ? translate(`news.event.${event}`) : event)
}
