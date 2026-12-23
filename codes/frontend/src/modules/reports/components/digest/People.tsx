// Everyone in a module there is a student report of: a face and a name each.
import { Avatar } from '@/components/ui/avatar'
import { ModulePick } from '@/components/ui/module-pick'
import { NoLearners } from '@/components/ui/no-learners'
import { PageHead } from '@/components/ui/page-head'
import type { Module } from '@/lib/dto'
import { useModule } from '@/lib/module'
import { nameParts, projectShort } from '@/lib/results'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { digestLink } from '@/modules/reports/lib/digest'

export function People({ modules }: { modules: readonly Module[] }) {
  const { t } = useWords()
  const [module, onModule] = useModule(modules, { replace: true })
  return (
    <>
      <PageHead icon="report" title={t('dig.pick')} lede={t('dig.pick.text')} />
      {module && <ModulePick modules={modules} value={module.key} onPick={onModule} testid="digest-module" />}
      {module?.learners.length ? (
        <section className="panel">
          <h2 className="titled">{module.title}</h2>
          <ul className="digest-people">
            {module.learners.map(learner => (
              <li key={learner.id}>
                <Link href={digestLink('student', learner.id)} data-testid={`digest-of-${learner.id}`}>
                  <Avatar name={learner.name} repo={learner.repo} />
                  <span>
                    {nameParts(learner.name).name}
                    <small>{projectShort(module, learner.project)}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <NoLearners icon="user" />
      )}
    </>
  )
}
