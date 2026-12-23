// Whether the checker is at work: rings of light in the colour of its last run, quicker while one goes on. A press opens the runs.
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import { RUN_HUE, RUN_ICON } from '@/lib/enums'
import { useLength } from '@/lib/length'
import { Link } from '@/lib/router'
import { CHECKER, useNewestRuns } from '@/lib/runs'
import { useWords } from '@/lib/words'

export function Orb() {
  const { t, ago, when, site } = useWords()
  const length = useLength()
  const { data } = useNewestRuns(site.news ? CHECKER : '')
  const run = data?.runs?.find(one => one.result === 'running') ?? data?.runs?.[0]
  const state = run?.result ?? 'unknown'
  const says = t(`orb.${state}`)
  const card = run && {
    title: run.name,
    value: t(`gh.result.${run.result}`),
    hue: RUN_HUE[run.result],
    icon: RUN_ICON[run.result],
    rows: [{ label: t('run.start'), value: when(run.at) }, ...(run.seconds ? [{ label: t('run.took'), value: length(run.seconds) }] : [])],
  }
  return (
    <Link
      className="orb-line"
      href={run ? `/runs/${CHECKER}/${run.id}` : '/runs'}
      data-state={state}
      data-testid="home-orb"
      style={{ '--b': run ? RUN_HUE[run.result] : 'var(--grey)' }}
      {...callout(card ?? { title: says, note: t('orb.note'), icon: 'play' })}
    >
      <span className="orb" aria-hidden="true">
        <i />
        <i />
        <i />
        <Icon name={run ? RUN_ICON[run.result] : 'play'} />
      </span>
      <span className="orb-says">
        <b>{says}</b>
        <small>{run ? `${run.name} · ${ago(run.at)}` : t('home.checked', { ago: ago(site.updated) })}</small>
      </span>
    </Link>
  )
}
