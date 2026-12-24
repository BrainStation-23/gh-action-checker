// What a result is about: the project, by a sign in its own colour, and where its code lies, joined in one capsule.
import { use, type ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'
import { RepoLink } from '@/components/ui/repo-link'
import { ask } from '@/lib/api'
import { branchKey, branchParts } from '@/lib/branch'
import { callout } from '@/lib/callout'
import type { Learner } from '@/lib/dto'
import type { Veil } from '@/lib/enums.generated'
import { moduleKeyOf, projectName, projectNumber, projectShort } from '@/lib/results'
import { Link } from '@/lib/router'
import { projectHue, projectIcon } from '@/lib/signs'
import { projectKey } from '@/lib/uses'
import { useWords } from '@/lib/words'

interface TagProps {
  /** a branch, a commit or a folder reads as code; a project as a name */
  source?: 'project' | 'git'
  className?: string
  icon: string
  /** what it is, and the whole of its name */
  title: string
  name: string
  hue?: string
  /** none in a row that is a link already */
  href?: string | undefined
  testid?: string
  /** what its name tells of a person */
  tells?: Veil
  children: ReactNode
}
export function Tag({ source = 'git', className = '', icon, title, name, hue = '', href, testid, tells, children }: TagProps) {
  const says = {
    className: `work-tag of-${source} ${className} ${hue}`,
    ...callout({ title, note: name, icon, noteTells: tells }),
    ...(testid && { 'data-testid': testid }),
  }
  const inside = (
    <>
      <Icon name={icon} />
      {tells ? <span data-tells={tells}>{children}</span> : children}
    </>
  )
  if (!href) return <span {...says}>{inside}</span>
  return (
    <Link href={href} {...says}>
      <span className="sr">{`${title}: `}</span>
      {inside}
    </Link>
  )
}

interface OfLearner {
  learner: Learner
  href?: string | undefined
  testid?: string
}
/** Nothing where all modules are one: there are several projects then. */
export function ProjectTag({ learner, ...rest }: OfLearner) {
  const words = useWords()
  const { translate, lang } = words
  const module = use(ask('results', lang)).modules.find(one => one.key === moduleKeyOf(learner.id))
  const index = module ? Object.keys(module.projects).indexOf(learner.project) : -1
  if (!module || index < 0) return null
  const name = projectName(words, module, learner.project)
  return (
    <Tag source="project" icon={projectIcon(index)} title={translate('place.project')} name={name} hue={projectHue(index)} {...rest}>
      <b>{projectNumber(words, module, learner.project)}</b> <i>{projectShort(module, learner.project)}</i>
    </Tag>
  )
}

/** The folders of its name stay quiet, the part that tells it apart reads first. */
export function BranchTag({ name, title, ...rest }: Omit<OfLearner, 'learner'> & { name: string; title?: string }) {
  const { translate } = useWords()
  const [folders, own] = branchParts(name)
  return (
    <Tag className="branch-tag" icon="branch" tells="branch" title={title ?? translate('place.branch')} name={name} {...rest}>
      {folders && <i>{folders}</i>}
      <b>{own}</b>
    </Tag>
  )
}

/** The branch, the commit and the way out to the host as one thing: they are one place. */
export const GitRef = ({ children }: { children: ReactNode }) => <span className="git-ref">{children}</span>

interface WorkTagsProps {
  learner: Learner
  /** what comes before them on their line */
  children?: ReactNode
  /** where a press leads: to all that have the same project or branch */
  linkTo?: (filter: { project: string } | { branch: string }) => string
  from?: string
  /** the way out to the repo after them; never in a row that is a link itself */
  repo?: boolean
}
export function WorkTags({ learner, children, linkTo, from, repo = false }: WorkTagsProps) {
  const testid = (what: string) => (from ? { testid: `${from}-${what}-${learner.id}` } : {})
  return (
    <span className="work-tags">
      {children}
      <ProjectTag learner={learner} href={linkTo?.({ project: projectKey(learner) })} {...testid('project')} />
      {(learner.branch || repo) && (
        <GitRef>
          {learner.branch && <BranchTag name={learner.branch} href={linkTo?.({ branch: branchKey(learner.branch) })} {...testid('tag')} />}
          {repo && <RepoLink learner={learner} from={from ?? 'work'} bare />}
        </GitRef>
      )}
    </span>
  )
}
