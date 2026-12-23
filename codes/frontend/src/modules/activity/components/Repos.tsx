// What each repo is made of: its lines by kind, on one scale so the sizes compare.
import { Panel } from '@/components/charts/panel'
import { Legend, StackBar } from '@/components/charts/StackBar'
import { Avatar } from '@/components/ui/avatar'
import { Rolling } from '@/components/ui/rolling'
import { guarded } from '@/components/ui/safe'
import { WorkTags } from '@/components/ui/work-tags'
import { measured } from '@/lib/measured'
import { nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { useOnlyWith } from '@/lib/scope'
import { useShuffle } from '@/lib/shuffle'
import { useWords } from '@/lib/words'
import { useShare } from '@/modules/activity/components/Panels'
import { fileKinds, type Row } from '@/modules/activity/lib/activity'

function ReposCard({ rows }: { rows: readonly Row[] }) {
  const { translate, short, full } = useWords()
  const share = useShare()
  const list = rows.toSorted((one, two) => two.repo.lines - one.repo.lines)
  const box = useShuffle<HTMLUListElement>(list.map(row => row.learner.id).join())
  const most = Math.max(1, ...rows.map(({ repo }) => repo.lines))
  const kinds = fileKinds([], kind => translate(`act.file.${kind}`))
  const onlyWith = useOnlyWith()
  return (
    <Panel id="repos" wide icon="layers" title={translate('act.repos')} note={translate('act.repos.text')}>
      <ul className="repo-bars" ref={box}>
        {list.map(({ learner, repo }) => (
          <li key={learner.id} data-row={learner.id}>
            <div className="whose">
              <Link href={`/learner/${learner.id}?tab=activity`} data-testid={`activity-repo-${learner.id}`}>
                <Avatar name={learner.name} repo={learner.repo} size="sm" />
                <span>{nameParts(learner.name).name}</span>
              </Link>
              <div className="whose-tags">
                <WorkTags learner={learner} linkTo={onlyWith} from="activity-size" repo />
              </div>
            </div>
            <div className="lines pc-wide" {...measured({ breadth: Math.max(1, (repo.lines / most) * 100) })}>
              <StackBar
                parts={fileKinds([repo], kind => translate(`act.file.${kind}`))}
                says={(part, size) =>
                  `${part.label}: ${translate('act.lines.n', { n: part.value, count: full(part.value) })}, ${share(size)}`
                }
              />
            </div>
            <p>
              <b>
                <Rolling text={short(repo.lines)} />
              </b>
              <small>{translate('act.files.n', { n: repo.files })}</small>
            </p>
          </li>
        ))}
      </ul>
      <Legend parts={kinds} />
    </Panel>
  )
}
export const Repos = guarded({ id: 'repos', icon: 'layers', title: 'act.repos', wide: true }, ReposCard)
