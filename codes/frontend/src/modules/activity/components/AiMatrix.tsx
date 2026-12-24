// Which AI tools each repo shows, and by what proof.
import { Panel } from '@/components/charts/panel'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import type { Activity, Proof, RepoActivity, Tool } from '@/lib/dto'
import { callout } from '@/lib/callout'
import { PROOF_ICON, STRENGTH_HUE } from '@/lib/enums'
import { nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { useShuffle } from '@/lib/shuffle'
import { useWords } from '@/lib/words'
import { Models } from '@/modules/activity/components/Models'
import { modelsOf, proofsOf, surest, toolsSeen, type Row } from '@/modules/activity/lib/activity'

/** A proof as a sentence: "4 commits signed". */
export function useProofText(): (proof: Proof) => string {
  const { translate } = useWords()
  return proof => translate(`act.proof.${proof.kind}.n`, { n: proof.count })
}

/** The surest proof of a tool in a repo: what shows it and how often. The other proofs are in the callout. */
function ProofMark({ tool, repo }: { tool: Tool; repo: RepoActivity }) {
  const { translate, full } = useWords()
  const text = useProofText()
  const [use, best] = [repo.tools.find(one => one.key === tool.key), surest(proofsOf(repo, tool.key))]
  if (!use || !best) return <span className="proof-none">{translate('act.none')}</span>
  return (
    <span
      className="way"
      data-strength={use.strength}
      {...callout({
        title: tool.name,
        value: translate(`ai.strength.${use.strength}`),
        note: use.proofs.map(text).join(', '),
        icon: PROOF_ICON[best.kind],
        hue: STRENGTH_HUE[use.strength],
      })}
    >
      <Icon name={PROOF_ICON[best.kind]} />
      <span>{translate(`act.proof.${best.kind}.short`)}</span>
      <b data-counts={best.kind === 'signed' ? 'commit' : undefined}>{full(best.count)}</b>
    </span>
  )
}

export function AiMatrix({ activity, rows }: { activity: Activity; rows: readonly Row[] }) {
  const { translate, list } = useWords()
  const box = useShuffle<HTMLTableSectionElement>(rows.map(row => row.learner.id).join())
  const repos = rows.map(row => row.repo)
  const { seen, unseen } = toolsSeen(activity, repos)
  return (
    <Panel id="ai-tools" wide icon="spark" title={translate('act.ai')} note={translate('act.ai.text')}>
      <div className="scroll">
        <table className="matrix">
          <thead>
            <tr>
              <td className="stays" />
              {seen.map(tool => (
                <th key={tool.key} scope="col">
                  <Icon name={tool.icon} className="tool" />
                  <span className="term" data-term={tool.key} tabIndex={0}>
                    {tool.name}
                  </span>
                  <small>{translate(`act.tool.${tool.kind}`)}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody ref={box}>
            {rows.map(({ learner, repo }) => (
              <tr key={learner.id} data-row={learner.id}>
                <th scope="row" className="stays">
                  <Link href={`/learner/${learner.id}?tab=ai`} data-testid={`activity-ai-${learner.id}`}>
                    <Avatar name={learner.name} repo={learner.repo} size="sm" />
                    <span>{nameParts(learner.name).name}</span>
                  </Link>
                </th>
                {seen.map(tool => (
                  <td key={tool.key}>
                    <ProofMark tool={tool} repo={repo} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Models activity={activity} models={modelsOf(repos)} />
      <p className="note">
        {unseen.length > 0 && `${translate('act.unseen', { tools: list(unseen.map(tool => tool.name)) })} `}
        {translate('act.ai.limit')}
      </p>
    </Panel>
  )
}
