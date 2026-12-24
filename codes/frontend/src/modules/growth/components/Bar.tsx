// Once the picture has gone up under the top bar, this says whose repo it is, and another one is one press away.
import { Select } from '@/components/ui/select'
import { Turn, turnTo } from '@/components/ui/turn'
import { useStuck } from '@/lib/dom'
import type { Grown, Learner, Module } from '@/lib/dto'
import { nameParts } from '@/lib/results'
import { useWords } from '@/lib/words'

interface BranchProps {
  grown: Grown
  /** where the choice is, for the name of its button */
  from: string
  onBranch: (name: string | null) => void
}
/** The branches with something in them: the one that is marked, with its medal, then the fullest. */
export function Branch({ grown, from, onBranch }: BranchProps) {
  const { translate } = useWords()
  const { branches, branch } = grown
  if (branches.length < 2) return null
  return (
    <Select
      label={translate('grow.branch')}
      icon="branch"
      options={branches.map(one => ({
        value: one.name,
        label: one.name,
        tells: 'branch',
        icon: one.checked ? 'medal' : 'branch',
        count: one.commits,
        counts: 'commit',
        group: translate(one.checked ? 'branch.checked' : 'branch.others'),
      }))}
      value={[branch]}
      testid={`${from}-branch`}
      onPick={([next]) => {
        onBranch(next && next !== branches[0]?.name ? next : null)
      }}
    />
  )
}

interface BarProps {
  module: Module
  learner: Learner
  grown: Grown | null
  linkTo: (learner: string) => string
  onBranch: (name: string | null) => void
}
export function Bar({ module, learner, grown, linkTo, onBranch }: BarProps) {
  const { translate } = useWords()
  const bar = useStuck<HTMLDivElement>()
  const { name } = nameParts(learner.name)
  const here = linkTo(learner.id)
  const places = module.learners.map(one => ({
    value: linkTo(one.id),
    label: nameParts(one.name).name,
    face: { name: one.name, repo: one.repo },
  }))
  return (
    <div className="grow-bar" ref={bar}>
      <div className="glass">
        <i className="rim" aria-hidden="true" />
        <Select
          look="here"
          label={translate('trail.change', { name })}
          icon="user"
          options={places}
          value={[here]}
          testid="grow-who"
          onPick={([next]) => {
            turnTo(next, { places, here })
          }}
        />
        <Turn places={places} here={here} testid="grow-turn" keepScroll />
        {grown && <Branch grown={grown} from="bar" onBranch={onBranch} />}
      </div>
    </div>
  )
}
