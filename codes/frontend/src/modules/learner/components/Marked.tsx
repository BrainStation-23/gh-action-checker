// What the marks are for, in one line: the project, where in the repo it was found, and the repo on its host. Each opens
// what it names.
import { Icon } from '@/components/ui/icon'
import { RepoLink } from '@/components/ui/repo-link'
import { BranchTag, GitRef, ProjectTag, Tag } from '@/components/ui/work-tags'
import { moduleKeyOf } from '@/lib/results'
import { withQuery } from '@/lib/router'
import { projectKey } from '@/lib/uses'
import { useWords } from '@/lib/words'
import type { TabProps } from '@/modules/learner/components/kit'

const SHORT = 7

export function Marked({ learner, href }: Pick<TabProps, 'learner' | 'href'>) {
  const { translate } = useWords()
  const { branch, folder, commit } = learner
  const sameProject = { module: moduleKeyOf(learner.id), project: projectKey(learner) }
  return (
    <div className="work-tags large marks-for">
      <span className="with-icon">
        <Icon name="medal" />
        {translate('marked.for')}
      </span>
      <ProjectTag learner={learner} href={withQuery('/results', new URLSearchParams(), sameProject)} testid="learner-project" />
      <GitRef>
        {branch && <BranchTag name={branch} href={href({ tab: 'branches' })} testid="learner-branch" />}
        {folder && (
          <Tag
            icon="folder"
            title={translate('place.folder')}
            name={folder}
            href={href({ tab: 'code', path: '.', ref: '' })}
            testid="learner-folder"
          >
            <b>{folder}</b>
          </Tag>
        )}
        {commit && (
          <Tag
            icon="commit"
            title={translate('place.commit')}
            name={commit}
            href={href({ tab: 'commits', commit, ref: '' })}
            testid="learner-commit"
          >
            <b>{commit.slice(0, SHORT)}</b>
          </Tag>
        )}
        <RepoLink learner={learner} from="learner-head" />
      </GitRef>
    </div>
  )
}
