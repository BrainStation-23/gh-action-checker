// Two or more learners side by side.
import { itemIcon, markOf, statusWord, surname } from '@/lib/results'
import type { Learner, Module } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'

export function Compare({ module, learners, onOpen }: { module: Module; learners: Learner[]; onOpen: (id: string) => void }) {
  const { t, num, site } = useWords()
  return (
    <div className="report-in">
      <h2>{t('compare.title', { n: learners.length })}</h2>
      <p>{t('compare.text')}</p>
      <div className="scroll" tabIndex={0} role="region" aria-label={t('compare')}>
        <table className="compare">
          <thead>
            <tr>
              <th scope="col">
                <span className="sr">{t('item')}</span>
              </th>
              {learners.map(learner => (
                <th key={learner.id} scope="col">
                  <button
                    type="button"
                    aria-label={t('report.of', { name: learner.name })}
                    data-tip={learner.name}
                    data-testid={`compare-open-${learner.id}`}
                    onClick={() => {
                      onOpen(learner.id)
                    }}
                  >
                    <Avatar name={learner.name} repo={learner.repo} />
                    <span>{surname(learner.name)}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {module.scoring.items.map(item => (
              <tr key={item.key}>
                <th scope="row">
                  <span className="with-icon">
                    <Icon name={itemIcon(site, item.key)} />
                    {item.short ?? item.title}
                    <small>/ {num(item.marks)}</small>
                  </span>
                </th>
                {learners.map(learner => {
                  const mark = markOf(module, learner, item.key)
                  return (
                    <td key={learner.id}>
                      <span
                        className={`cell ${mark.status}`}
                        data-tip={`${learner.name}, ${item.title}: ${statusWord(module, mark.status)}`}
                      >
                        {num(mark.earned)}
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{t('total')}</th>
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
