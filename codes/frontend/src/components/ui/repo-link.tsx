// The way out to a learner's repo on its host: at the branch and folder that were checked, or at its front page.
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import type { Learner } from '@/lib/dto'
import { homeOf } from '@/lib/host'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'

interface RepoLinkProps {
  learner: Pick<Learner, 'id' | 'repo' | 'branch' | 'folder'>
  /** the sign alone, in a row that is short of room; its callout says the rest */
  bare?: boolean
  from: string
}
export function RepoLink({ learner, bare = false, from }: RepoLinkProps) {
  const { translate, site } = useWords()
  const { repo, branch } = learner
  const title = translate('repo.open', { host: site.host.name })
  return (
    <Link
      className={`repo-link ${bare ? 'bare' : ''}`}
      href={homeOf(site.host, learner)}
      aria-label={`${title}: ${repo}`}
      data-testid={`${from}-repo-${learner.id}`}
      {...callout({ title, note: [repo, branch].filter(Boolean).join(' · '), icon: site.host.icon, noteTells: 'person' })}
    >
      <Icon name={site.host.icon} />
      {!bare && <span>{repo.split('/')[1] ?? repo}</span>}
      <Icon name="out" />
    </Link>
  )
}
