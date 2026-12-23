// Everyone in a module there is a student report of: a face and a name each.
import { Joined } from '@/components/ui/joined'
import { Avatar } from '@/components/ui/avatar'
import { ModulePick } from '@/components/ui/module-pick'
import { NoLearners } from '@/components/ui/no-learners'
import { PageHead } from '@/components/ui/page-head'
import { RepoLink } from '@/components/ui/repo-link'
import { WorkTags } from '@/components/ui/work-tags'
import type { Module } from '@/lib/dto'
import { useModule } from '@/lib/module'
import { nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { digestLink } from '@/modules/reports/lib/digest'

function Named({ name: whole }: { name: string }) {
  const { name, code } = nameParts(whole)
  return (
    <b>
      {name} {code && <small>{code}</small>}
    </b>
  )
}

export function People({ modules }: { modules: readonly Module[] }) {
  const { translate } = useWords()
  const [module, onModule] = useModule(modules, { replace: true })
  return (
    <>
      <PageHead icon="report" title={translate('dig.pick')} lede={translate('dig.pick.text')} />
      {module && (
        <Joined>
          <ModulePick modules={modules} value={module.key} onPick={onModule} testid="digest-module" />
        </Joined>
      )}
      {module?.learners.length ? (
        <section className="panel">
          <h2 className="titled">{module.title}</h2>
          <ul className="digest-people">
            {module.learners.map(learner => (
              <li key={learner.id}>
                <Link href={digestLink('student', learner.id)} data-testid={`digest-of-${learner.id}`}>
                  <Avatar name={learner.name} repo={learner.repo} />
                  <span>
                    <Named name={learner.name} />
                    <WorkTags learner={learner} />
                  </span>
                </Link>
                <RepoLink learner={learner} from="digest" bare />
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
