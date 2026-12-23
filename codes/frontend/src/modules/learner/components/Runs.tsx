// The learner's own workflow runs: the list, or one run opened up.
import '@/styles/calendar.css'
import '@/styles/runs.css'
import { TabShape } from '@/components/shapes/tabs'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { RepoLink } from '@/components/ui/repo-link'
import { Refusal } from '@/components/ui/refusal'
import { Rolling } from '@/components/ui/rolling'
import { useMaybe } from '@/lib/api'
import { linkTo } from '@/lib/host'
import { go, useRoute, withQuery } from '@/lib/router'
import { useNewestRuns } from '@/lib/runs'
import { useWords } from '@/lib/words'
import type { TabProps } from '@/modules/learner/components/kit'
import { Wait } from '@/modules/learner/components/kit'
import { LiveMark } from '@/modules/runs/components/LiveMark'
import { Results } from '@/modules/runs/components/Results'
import { RunFilters } from '@/modules/runs/components/RunFilters'
import { RunRows } from '@/modules/runs/components/RunRows'
import { RunView } from '@/modules/runs/components/RunView'
import { ANY_RUN, isOf, isWanted, wantedOf } from '@/modules/runs/lib/list'

const OWN_FILTERS = ['workflow', 'event'] as const

function List({ learner, param, href }: TabProps) {
  const { query } = useRoute()
  const { translate, lang, span, site } = useWords()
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
          title={translate(`run.lost.${data.says}`)}
          why={translate(`run.lost.${data.says}.text`, { wait: span(data.again) })}
          page={page}
          busy={live.asking}
          testid="learner-runs-again"
          onAgain={live.again}
        />
      </section>
    )
  if (!runs.length)
    return (
      <Empty icon={site.host.runsIcon} title={translate('run.none')}>
        <p>{translate('run.none.text')}</p>
        <a className="btn plain" href={page} target="_blank" rel="noopener noreferrer">
          <Icon name={site.host.icon} />
          <span>{translate('gh.open')}</span>
        </a>
      </Empty>
    )
  const items = runs.map(run => ({ id: learner.id, repo: learner.repo, run, learner }))
  const wanted = wantedOf(name => param(name === 'branch' ? 'ref' : name))
  const list = items.filter(item => isWanted(item, wanted))
  const rows = list.filter(item => isOf(item, wanted.result))
  const set = (changes: Record<string, string | null>) => {
    go(withQuery(`/learner/${learner.id}`, query, changes), { replace: true, keepScroll: true, glide: true })
  }
  return (
    <section className="panel">
      <header className="run-list-head">
        <h2 className="with-icon">
          <Icon name={site.host.runsIcon} />
          <Rolling text={translate('run.of.repo', { n: runs.length })} />
        </h2>
        <div className="right">
          <LiveMark moving={live.moving} seconds={data?.again ?? 0} onAgain={live.again} />
          <RepoLink learner={learner} from="learner-runs" />
        </div>
      </header>
      <div className="run-list-head">
        <div className="filters">
          <RunFilters items={items} modules={[]} tools={[]} wanted={wanted} filters={OWN_FILTERS} from="learner-runs" onSet={set} />
          {rows.length < items.length && (
            <Button
              look="quiet"
              icon="undo"
              data-testid="learner-runs-clear"
              onClick={() => {
                set({ ...ANY_RUN, ref: null })
              }}
            >
              {translate('clear')}
            </Button>
          )}
        </div>
        <Results items={list} value={wanted.result} from="learner-runs" onSet={set} />
      </div>
      {rows.length ? (
        <RunRows items={rows} hrefOf={item => href({ tab: 'runs', run: String(item.run.id) })} />
      ) : (
        <Empty icon="play" title={translate('run.none.missing')} />
      )}
    </section>
  )
}

export default function Runs(props: TabProps) {
  const { learner, param, href } = props
  const { translate } = useWords()
  if (!param('run')) return <List {...props} />
  return (
    <RunView
      id={learner.id}
      repo={learner.repo}
      run={param('run')}
      job={param('job')}
      back={{ href: href({ tab: 'runs' }), text: translate('run.all') }}
      hrefOf={job => href({ tab: 'runs', run: param('run'), job: String(job) })}
      branchHref={name => href({ tab: 'commits', ref: name })}
      commitHref={sha => href({ tab: 'commits', commit: sha })}
      fileHref={(path, line) => href({ tab: 'code', path, line: line ? String(line) : '' })}
    />
  )
}
