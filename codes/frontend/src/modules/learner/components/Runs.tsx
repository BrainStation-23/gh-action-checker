// The learner's own workflow runs: the list, or one run opened up.
import { Icon } from '@/components/ui/icon'
import '@/styles/runs.css'
import { TabShape } from '@/components/shapes/tabs'
import { Empty } from '@/components/ui/feedback'
import { Refusal } from '@/components/ui/refusal'
import { Rolling } from '@/components/ui/rolling'
import { useMaybe } from '@/lib/api'
import { linkTo } from '@/lib/host'
import { useNewestRuns } from '@/lib/runs'
import { useWords } from '@/lib/words'
import type { TabProps } from '@/modules/learner/components/kit'
import { Wait } from '@/modules/learner/components/kit'
import { LiveMark } from '@/modules/runs/components/LiveMark'
import { RunRows } from '@/modules/runs/components/RunRows'
import { RunView } from '@/modules/runs/components/RunView'

function List({ learner, href }: TabProps) {
  const { t, lang, span, site } = useWords()
  const live = useNewestRuns(learner.id)
  const { data } = live
  const news = useMaybe('host', lang)?.learners[learner.id]
  const runs = data?.runs ?? (news?.state === 'ready' ? news.runs.last : [])
  if (!data && !runs.length && live.error) throw live.error
  if (!data && !live.error)
    return (
      <Wait>
        <TabShape tab="runs" />
      </Wait>
    )
  const page = linkTo(site.host, 'repo', learner.repo)
  if (!runs.length && data && data.says !== 'ready')
    return (
      <section className="panel troubled">
        <Refusal
          says={data.says}
          title={t(`run.lost.${data.says}`)}
          why={t(`run.lost.${data.says}.text`, { wait: span(data.again) })}
          page={page}
          busy={live.asking}
          testid="learner-runs-again"
          onAgain={live.again}
        />
      </section>
    )
  if (!runs.length)
    return (
      <Empty icon={site.host.runsIcon} title={t('run.none')}>
        <p>{t('run.none.text')}</p>
        <a className="btn plain" href={page} target="_blank" rel="noopener noreferrer">
          <Icon name={site.host.icon} />
          <span>{t('gh.open')}</span>
        </a>
      </Empty>
    )
  return (
    <section className="panel">
      <div className="filters">
        <h2>
          <Icon name={site.host.runsIcon} />
          <Rolling text={t('run.of.repo', { n: runs.length })} />
        </h2>
        <LiveMark moving={live.moving} seconds={data?.again ?? 0} onAgain={live.again} />
      </div>
      <RunRows
        items={runs.map(run => ({ id: learner.id, repo: learner.repo, run, learner }))}
        hrefOf={item => href({ tab: 'runs', run: String(item.run.id) })}
      />
    </section>
  )
}

export default function Runs(props: TabProps) {
  const { learner, at, href } = props
  const { t } = useWords()
  if (!at('run')) return <List {...props} />
  return (
    <RunView
      id={learner.id}
      repo={learner.repo}
      run={at('run')}
      job={at('job')}
      back={{ href: href({ tab: 'runs' }), text: t('run.all') }}
      hrefOf={job => href({ tab: 'runs', run: at('run'), job: String(job) })}
      commitHref={sha => href({ tab: 'commits', commit: sha })}
      fileHref={(path, line) => href({ tab: 'code', path, line: line ? String(line) : '' })}
    />
  )
}
