// Runs one under another: how each came out, what it was, how long it took.
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { RepoLink } from '@/components/ui/repo-link'
import { Rolling } from '@/components/ui/rolling'
import { BranchTag, ProjectTag } from '@/components/ui/work-tags'
import { callout } from '@/lib/callout'
import { RUN_HUE, RUN_ICON } from '@/lib/enums'
import type { RunResult } from '@/lib/enums.generated'
import { useLength } from '@/lib/length'
import { measured } from '@/lib/measured'
import { nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { RESULT_CLASS, useEventName } from '@/lib/runs'
import { useShuffle } from '@/lib/shuffle'
import { useWords } from '@/lib/words'
import type { RunItem } from '@/modules/runs/lib/list'

export const RunMark = ({ result, large = false }: { result: RunResult; large?: boolean }) => (
  <span className={`run-mark ${RESULT_CLASS[result]} ${large ? 'large' : ''}`} data-moving={result === 'running' || undefined}>
    <Icon name={RUN_ICON[result]} />
  </span>
)

interface RunRowsProps {
  items: readonly RunItem[]
  hrefOf: (item: RunItem) => string
}
export function RunRows({ items, hrefOf }: RunRowsProps) {
  const { translate, ago, when, digits, site } = useWords()
  const [length, eventName] = [useLength(), useEventName()]
  const most = Math.max(1, ...items.map(item => item.run.seconds ?? 0))
  const box = useShuffle<HTMLOListElement>(items.map(item => `${item.id}-${item.run.id}`).join())
  return (
    <ol className="run-rows" ref={box}>
      {items.map(item => {
        const { run, learner } = item
        const { name: who, code } = learner ? nameParts(learner.name) : { name: translate('run.own'), code: '' }
        const home = learner ?? { id: item.id, repo: item.repo, branch: '', folder: '' }
        const took = run.result === 'running' ? translate('gh.result.running') : length(run.seconds)
        return (
          <li key={`${item.id}-${run.id}`} data-row={`${item.id}-${run.id}`}>
            <Link
              href={hrefOf(item)}
              data-testid={`run-row-${run.id}`}
              {...callout({
                title: `${run.name} #${digits(run.number)}`,
                value: translate(`gh.result.${run.result}`),
                hue: RUN_HUE[run.result],
                icon: RUN_ICON[run.result],
                rows: [
                  { label: translate('run.repo'), value: who },
                  { label: translate('run.branch'), value: run.branch, tells: 'branch' },
                  { label: translate('run.event'), value: eventName(run.event) },
                  { label: translate('run.start'), value: when(run.at), tells: 'date' },
                  { label: translate('run.took'), value: took },
                ],
              })}
            >
              <RunMark result={run.result} />
              <span className="run-what">
                <b>{run.name}</b>
                <small>
                  <code>#{digits(run.number)}</code>
                </small>
              </span>
              <span className="run-who">
                {learner ? <Avatar name={learner.name} repo={learner.repo} size="sm" /> : <Icon name={site.host.runsIcon} />}
                <span>
                  <span className="run-person">
                    <b>{who}</b>
                    {code && <small>{code}</small>}
                  </span>
                  <span className="work-tags">
                    {learner && <ProjectTag learner={learner} />}
                    {run.branch && <BranchTag name={run.branch} title={translate('run.branch')} />}
                  </span>
                </span>
              </span>
              <span className="run-cause">{eventName(run.event)}</span>
              <span className="run-took">
                <span>
                  <Rolling text={took} />
                </span>
                <i className={`thin ${RUN_HUE[run.result]}`} {...measured({ v: (run.seconds ?? 0) / most })} />
              </span>
              <time dateTime={run.at} data-tells="date">
                {ago(run.at)}
              </time>
              <Icon name="next" />
            </Link>
            <RepoLink learner={home} from={`run-${run.id}`} bare />
          </li>
        )
      })}
    </ol>
  )
}
