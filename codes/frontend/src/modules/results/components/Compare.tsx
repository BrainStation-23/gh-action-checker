// Two or more learners side by side.
import { isJoined } from '@/lib/joined'
import { isWeighed, itemIcon, markOf, shortName } from '@/lib/results'
import type { Learner, Module } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { CompareRadar } from '@/modules/results/components/CompareRadar'
import { cardOf } from '@/modules/results/lib/card'
import { Avatar } from '@/components/ui/avatar'
import { callout } from '@/lib/callout'
import { Icon } from '@/components/ui/icon'
import { Logos } from '@/components/ui/logos'
import { RepoLink } from '@/components/ui/repo-link'
import { BranchTag, ProjectTag } from '@/components/ui/work-tags'

/** What each one's marks are for, over the marks. */
function Work({ learners }: { learners: readonly Learner[] }) {
  const { translate } = useWords()
  const rows = [
    { key: 'project', icon: 'folder', title: translate('project'), draw: (learner: Learner) => <ProjectTag learner={learner} /> },
    {
      key: 'branch',
      icon: 'branch',
      title: translate('run.branch'),
      draw: ({ branch }: Learner) => (branch ? <BranchTag name={branch} /> : '-'),
    },
    { key: 'repo', icon: 'fork', title: translate('repo'), draw: (learner: Learner) => <RepoLink learner={learner} from="compare" bare /> },
  ]
  return rows.map(({ key, icon, title, draw }) => (
    <tr key={key}>
      <th scope="row" className="stays">
        <span className="with-icon">
          <Icon name={icon} />
          {title}
        </span>
      </th>
      {learners.map(learner => (
        <td key={learner.id}>{draw(learner)}</td>
      ))}
    </tr>
  ))
}

export function Compare({ module, learners, onOpen }: { module: Module; learners: Learner[]; onOpen: (id: string) => void }) {
  const words = useWords()
  const { translate, num, site } = words
  return (
    <div className="report-in">
      <h2>
        <Icon name="people" />
        {translate('compare.title', { n: learners.length })}
      </h2>
      <p>{translate('compare.text')}</p>
      <CompareRadar module={module} learners={learners} />
      <div className="scroll" tabIndex={0} role="region" aria-label={translate('compare')}>
        <table className="compare">
          <thead>
            <tr>
              <th scope="col" className="stays">
                <span className="sr">{translate('item')}</span>
              </th>
              {learners.map(learner => (
                <th key={learner.id} scope="col">
                  <button
                    type="button"
                    aria-label={translate('report.of', { name: learner.name })}
                    data-tip={learner.name}
                    data-testid={`compare-open-${learner.id}`}
                    onClick={() => {
                      onOpen(learner.id)
                    }}
                  >
                    <Avatar name={learner.name} repo={learner.repo} />
                    <span>{shortName(learner.name, learners)}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!isJoined(module) && <Work learners={learners} />}
            {module.scoring.items.map(item => (
              <tr key={item.key}>
                <th scope="row" className="stays">
                  <span className="with-icon">
                    <Icon name={itemIcon(site, item.key)} />
                    {item.title}
                    <small>/ {num(item.marks)}</small>
                  </span>
                </th>
                {learners.map(learner => {
                  const mark = markOf(module, learner, item.key)
                  return (
                    <td key={learner.id}>
                      <span
                        className={`cell ${mark.status}`}
                        {...callout(cardOf(module, item, mark, words, shortName(learner.name, learners)))}
                      >
                        {isWeighed(mark) ? num(mark.earned) : '-'}
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
            <tr>
              <th scope="row" className="stays">
                <span className="with-icon">
                  <Icon name="cube" />
                  {translate('tech.title')}
                </span>
              </th>
              {learners.map(learner => (
                <td key={learner.id}>
                  <Logos learner={learner} most={5} />
                </td>
              ))}
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="stays">
                <Icon name="sigma" />
                {translate('total')}
              </th>
              {learners.map(learner => (
                <td key={learner.id}>
                  <b>{num(learner.percent)}%</b>
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
