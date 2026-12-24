// Which of the learner's projects the page is about, and which branch its tabs show. Both stay from tab to tab.
import { use, useEffect, useState } from 'react'
import { Icon } from '@/components/ui/icon'
import type { Option } from '@/components/ui/option'
import { Select } from '@/components/ui/select'
import { ask } from '@/lib/api'
import { branchParts } from '@/lib/branch'
import type { Learner } from '@/lib/dto'
import type { Branch } from '@/lib/host'
import { elsewhere } from '@/lib/joined'
import { projectName } from '@/lib/results'
import { go, Link, withQuery } from '@/lib/router'
import { projectIcon } from '@/lib/signs'
import { useWords } from '@/lib/words'
import type { TabProps } from '@/modules/learner/components/kit'
import type { Tab } from '@/modules/learner/lib/tabs'

/** These show one branch at a time, the checked one unless another is asked for. The others count them all. */
const OF_ONE: readonly Tab[] = ['marks', 'code', 'commits']
/** These count anew for the branch that is picked. */
const COUNTED: readonly Tab[] = ['activity', 'ai']

function ProjectPick({ learner, tab }: { learner: Learner; tab: Tab }) {
  const words = useWords()
  const { translate, lang } = words
  const turns = elsewhere(use(ask('results', lang)).modules, learner)
  if (turns.length < 2) return null
  return (
    <Select
      label={translate('facet.project')}
      icon="folder"
      value={[learner.id]}
      options={turns.map(({ module, learner: one }) => ({
        value: one.id,
        label: projectName(words, module, one.project),
        icon: projectIcon(Object.keys(module.projects).indexOf(one.project)),
        group: module.title,
      }))}
      testid="learner-project-pick"
      onPick={([next]) => {
        if (next && next !== learner.id) go(withQuery(`/learner/${next}`, new URLSearchParams(), { tab }), { keepScroll: true })
      }}
    />
  )
}

/** The names, once the code host has told them. The one that is checked is known at once. */
function useBranches({ learner, host }: Pick<TabProps, 'learner' | 'host'>): readonly Branch[] | null {
  const [found, setFound] = useState<readonly Branch[] | null>(null)
  useEffect(() => {
    let live = true
    host.branches().then(
      branches => {
        if (live) setFound(branches)
      },
      () => undefined,
    )
    return () => {
      live = false
    }
  }, [host, learner.id])
  return found
}

interface ScopeProps extends Pick<TabProps, 'learner' | 'host'> {
  tab: Tab
  branch: string
  onBranch: (name: string) => void
}
function BranchPick({ learner, host, tab, branch, onBranch }: ScopeProps) {
  const { translate } = useWords()
  const found = useBranches({ learner, host })
  const isOfOne = OF_ONE.includes(tab)
  const names = [...new Set([learner.branch, ...(found ?? []).map(one => one.name), branch])].filter(Boolean)
  if (names.length < 2) return null
  const options = names.map((name): Option => ({
    value: name,
    label: name,
    tells: 'branch',
    short: branchParts(name)[1],
    icon: name === learner.branch ? 'medal' : 'branch',
    group: translate(name === learner.branch ? 'branch.checked' : 'branch.others'),
  }))
  const every: Option = { value: '', label: translate('branch.all'), icon: 'merged', group: translate('branch.together') }
  return (
    <Select
      label={translate('facet.branch')}
      icon="branch"
      value={[branch || (isOfOne ? learner.branch : '')]}
      options={isOfOne ? options : [every, ...options]}
      testid="learner-branch-pick"
      onPick={([next = '']) => {
        onBranch(isOfOne && next === learner.branch ? '' : next)
      }}
    />
  )
}

/** The marks are of one branch only: another one that is picked says so, and where it was marked, if anywhere. */
export function OtherBranch({ learner, branch, back }: { learner: Learner; branch: string; back: string }) {
  const { translate, num, lang } = useWords()
  const marked = elsewhere(use(ask('results', lang)).modules, learner).filter(
    ({ learner: one }) => one.id !== learner.id && one.repo === learner.repo && one.branch === branch,
  )
  if (!branch || branch === learner.branch) return null
  return (
    <p className="notice" role="status">
      <Icon name="info" />
      <span data-tells="branch">
        {translate(marked.length ? 'marks.other.marked' : 'marks.other', {
          branch: branchParts(branch)[1],
          checked: branchParts(learner.branch)[1],
        })}
      </span>
      {marked.map(({ module, learner: one }) => (
        <Link key={one.id} href={`/learner/${one.id}`} data-testid={`learner-marked-in-${module.key}`}>
          {module.title}, {num(one.percent)}%
        </Link>
      ))}
      <Link href={back} data-testid="learner-branch-back">
        {translate('marks.other.back')}
      </Link>
    </p>
  )
}

export function Scope(props: ScopeProps) {
  const { translate } = useWords()
  return (
    <div className="page-scope" role="group" aria-label={translate('scope')}>
      <ProjectPick learner={props.learner} tab={props.tab} />
      <BranchPick {...props} />
      {props.branch && COUNTED.includes(props.tab) && (
        <p className="count" role="status" data-tells="branch">
          {translate('branch.only', { branch: branchParts(props.branch)[1] })}
        </p>
      )}
    </div>
  )
}
