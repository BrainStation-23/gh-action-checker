// Which AI tools each repo shows, and by what proof.
import { Panel } from '@/components/charts/panel'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import type { Activity, Proof } from '@/lib/dto'
import { PROOF_ICON, PROOF_KINDS } from '@/lib/enums'
import { nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { modelsOf, proofsOf, surest, toolsSeen, type Row } from '@/modules/activity/lib/activity'

/** A proof as a sentence: "4 commits signed". */
export function useProofText(): (proof: Proof) => string {
  const { t } = useWords()
  return proof => t(`act.proof.${proof.kind}.n`, { n: proof.count })
}

export function ProofMark({ proofs, name }: { proofs: readonly Proof[]; name: string }) {
  const { t } = useWords()
  const text = useProofText()
  const best = surest(proofs)
  const says = `${name}: ${best ? proofs.map(text).join(', ') : t('act.none')}`
  return (
    <span className={`proof ${best?.kind ?? 'none'}`} data-tip={says}>
      {best && <Icon name={PROOF_ICON[best.kind]} />}
      <span className="sr">{says}</span>
    </span>
  )
}

export function ProofKey() {
  const { t } = useWords()
  return (
    <p className="key proof-key">
      {PROOF_KINDS.values.map(kind => (
        <span key={kind}>
          <span className={`proof ${kind}`}>
            <Icon name={PROOF_ICON[kind]} />
          </span>
          {t(`act.proof.${kind}`)}
        </span>
      ))}
    </p>
  )
}

export function Models({ models }: { models: readonly (readonly [string, number])[] }) {
  const { t } = useWords()
  if (!models.length) return null
  return (
    <p className="models">
      {t('act.models')}
      {models.map(([name, count]) => (
        <span key={name} className="chip">
          {name}
          <small>{t('act.commits.n', { n: count })}</small>
        </span>
      ))}
    </p>
  )
}

export function AiMatrix({ activity, rows }: { activity: Activity; rows: readonly Row[] }) {
  const { t, list } = useWords()
  const repos = rows.map(row => row.repo)
  const { seen, unseen } = toolsSeen(activity, repos)
  return (
    <Panel id="ai" wide icon="spark" title={t('act.ai')} note={t('act.ai.text')}>
      <div className="scroll">
        <table className="matrix">
          <thead>
            <tr>
              <td />
              {seen.map(tool => (
                <th key={tool.key} scope="col">
                  {tool.name}
                  <small>{t(`act.tool.${tool.kind}`)}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ learner, repo }) => (
              <tr key={learner.id}>
                <th scope="row">
                  <Link href={`/learner/${learner.id}?tab=activity`} data-testid={`activity-ai-${learner.id}`}>
                    <Avatar name={learner.name} repo={learner.repo} size="sm" />
                    {nameParts(learner.name).name}
                  </Link>
                </th>
                {seen.map(tool => (
                  <td key={tool.key}>
                    <ProofMark proofs={proofsOf(repo, tool.key)} name={tool.name} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ProofKey />
      <Models models={modelsOf(repos)} />
      <p className="note">
        {unseen.length > 0 && `${t('act.unseen', { tools: list(unseen.map(tool => tool.name)) })} `}
        {t('act.ai.limit')}
      </p>
    </Panel>
  )
}
