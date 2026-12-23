// Whether the checker is at work: a ring of light in the colour of its last run, at work while one goes on. A press opens the runs.
import { lazy, Suspense, useState } from 'react'
import { callout } from '@/lib/callout'
import type { NewestRuns, OneRun, Run } from '@/lib/dto'
import { RUN_HUE, RUN_ICON } from '@/lib/enums'
import { useLength } from '@/lib/length'
import { Link } from '@/lib/router'
import { CHECKER, didSave, useNewestRuns, useOneRun } from '@/lib/runs'
import { useWords } from '@/lib/words'

const Ring = lazy(() => import('@/modules/home/components/Ring'))

type State = Run['result'] | 'saved' | 'unknown'
const newestOf = (data: NewestRuns | undefined) => data?.runs?.find(one => one.result === 'running') ?? data?.runs?.[0]
/** A red run is looked into before it is called failed. Until its jobs are known nothing is claimed. */
function stateOf(run: Run | undefined, looked: OneRun | undefined): State {
  if (!run) return 'unknown'
  if (run.result !== 'failed') return run.result
  if (!looked?.jobs) return 'unknown'
  return didSave(looked) ? 'saved' : 'failed'
}
const LOOKS_LIKE: Readonly<Record<State, Run['result'] | null>> = {
  running: 'running',
  passed: 'passed',
  saved: 'passed',
  failed: 'failed',
  stopped: 'stopped',
  unknown: null,
}

export function Orb() {
  const { translate, ago, when, site } = useWords()
  const length = useLength()
  const [pointed, setPointed] = useState(false)
  const { data } = useNewestRuns(site.news ? CHECKER : '')
  const run = newestOf(data)
  const { data: looked } = useOneRun(CHECKER, run?.result === 'failed' ? String(run.id) : '')
  const state = stateOf(run, looked)
  const look = LOOKS_LIKE[state]
  const says = translate(`orb.${state}`)
  const card = run &&
    look && {
      title: run.name,
      value: translate(`gh.result.${look}`),
      hue: RUN_HUE[look],
      icon: RUN_ICON[look],
      ...(state === 'saved' && { note: translate('orb.saved.note', { host: site.host.name }) }),
      rows: [
        { label: translate('run.start'), value: when(run.at) },
        ...(run.seconds ? [{ label: translate('run.took'), value: length(run.seconds) }] : []),
      ],
    }
  return (
    <Link
      className={`orb-line ${look ? RUN_HUE[look] : 'hue-grey'}`}
      href={run ? `/runs/${CHECKER}/${run.id}` : '/runs'}
      data-state={state}
      data-testid="home-orb"
      onPointerEnter={event => setPointed(event.pointerType === 'mouse')}
      onPointerLeave={() => setPointed(false)}

      {...callout(card ?? { title: says, note: translate('orb.note'), icon: 'play' })}
    >
      <span className="orb" aria-hidden="true">
        <Suspense fallback={<i className="orb-wait" />}>
          <Ring look={look} pointed={pointed} />
        </Suspense>
      </span>
      <span className="orb-says">
        <b>{says}</b>
        <small>{run ? `${run.name} · ${ago(run.at)}` : translate('home.checked', { ago: ago(site.updated) })}</small>
      </span>
    </Link>
  )
}
