// The work with AI in one repo: how it shows, which tools and models, how far the work got, the tokens it may have taken,
// the instructions that were kept or missed, and what its documents say is there but is not.
import type { WorkProps, Href } from '@/modules/activity/lib/props'
import '@/styles/activity.css'
import '@/styles/graphs.css'
import '@/styles/ai.css'
import { use, useState } from 'react'
import { Fact } from '@/components/charts/Fact'
import { Panel } from '@/components/charts/panel'
import { StackBar } from '@/components/charts/StackBar'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { ask, askWork } from '@/lib/api'
import type { Learner, RepoActivity } from '@/lib/dto'
import { CLAIM_ICON, PROOF_ICON } from '@/lib/enums'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Papers, Talk } from '@/modules/activity/components/AiLog'
import { useProofText } from '@/modules/activity/components/AiMatrix'
import { LearnerWays } from '@/modules/activity/components/LearnerWays'
import { Models } from '@/modules/activity/components/Models'
import { useShare } from '@/modules/activity/components/Panels'
import { fileAt, Samples } from '@/modules/activity/components/Samples'
import { Spent } from '@/modules/activity/components/Spent'
import { Boxes, StageRoad } from '@/modules/activity/components/StageRoad'
import { Waiting } from '@/modules/activity/components/Waiting'
import { StrengthMark } from '@/modules/activity/components/Ways'
import { emptyWord, isRead } from '@/modules/activity/lib/activity'
import { keptOf, rangeOf, rulesOf, tokenParts, type Rule } from '@/modules/activity/lib/ai'

const FIRST_CLAIMS = 8

function Facts({ repo, rules }: { repo: RepoActivity; rules: readonly Rule[] }) {
  const { translate, full, short } = useWords()
  const share = useShare()
  const { claims, tokens, log } = repo
  const [kept, signed] = [keptOf(rules), repo.signed / repo.commits]
  const [followed, right] = [rules.length ? kept / rules.length : 0, claims.checked ? 1 - claims.wrong / claims.checked : 0]
  return (
    <ul className="facts">
      <Fact
        icon="spark"
        hue="hue-chart-1"
        term="signed"
        label={translate('ai.signed')}
        value={share(signed)}
        note={translate('ai.signed.note', { a: repo.signed, b: repo.commits })}
        share={signed}
      />
      <Fact
        icon="rule"
        hue="hue-green"
        term="instructions"
        label={translate('ai.followed')}
        value={rules.length ? share(followed) : '–'}
        note={translate('ai.followed.note', { a: kept, b: rules.length })}
        share={followed}
      />
      <Fact
        icon="target"
        hue="hue-chart-2"
        term="hallucination"
        label={translate('ai.right')}
        value={claims.checked ? share(right) : '–'}
        note={translate('ai.right.note', { a: claims.wrong, b: claims.checked })}
        share={right}
      />
      <Fact
        icon="chip"
        hue="hue-chart-4"
        term="token"
        label={translate('ai.tokens')}
        value={tokens.most ? rangeOf(short, tokens) : '–'}
        note={translate('ai.tokens.note')}
      />
      <Fact
        icon="chat"
        hue="hue-chart-6"
        term="prompt"
        label={translate('ai.asked')}
        value={full(log.asked)}
        note={translate('ai.asked.note', { n: full(log.entries) })}
      />
    </ul>
  )
}

function Tools({ activity, repo, href }: WorkProps) {
  const { translate, list, date } = useWords()
  const text = useProofText()
  const found = activity.tools.flatMap(tool => {
    const use = repo.tools.find(one => one.key === tool.key)
    return use ? [{ ...use, tool }] : []
  })
  const unseen = activity.tools.filter(tool => !found.some(one => one.tool.key === tool.key)).map(tool => tool.name)
  return (
    <Panel wide hint="tools-one" icon="spark" title={translate('act.ai.this')} note={translate('act.ai.one')}>
      <ul className="proofs">
        {found.map(({ tool, proofs, strength }) => (
          <li key={tool.key}>
            <p>
              <Icon name={tool.icon} className="tool" />
              <b className="term" data-term={tool.key} tabIndex={0}>
                {tool.name}
              </b>
              <small>{translate(`act.tool.${tool.kind}`)}</small>
              <StrengthMark strength={strength} />
            </p>
            {proofs.map(proof => (
              <p key={proof.kind}>
                <span className={`proof ${proof.kind}`}>
                  <Icon name={PROOF_ICON[proof.kind]} />
                </span>
                {text(proof)}
                {proof.since && <small>{translate('act.since', { day: date(proof.since, 'short') })}</small>}
                <Samples gives={proof.kind === 'signed' ? 'commit' : 'file'} samples={proof.samples} repo={repo} href={href} />
              </p>
            ))}
          </li>
        ))}
      </ul>
      <h3 className="models-head">{translate('ai.models')}</h3>
      <Models
        activity={activity}
        models={repo.models}
        samples={({ source, samples }) => (
          <Samples gives={source === 'signed' ? 'commit' : 'file'} samples={samples} repo={repo} href={href} />
        )}
      />
      <p className="note">
        {unseen.length > 0 && `${translate('act.unseen', { tools: list(unseen) })} `}
        {translate('act.ai.limit')}
      </p>
    </Panel>
  )
}

function TokenGuess({ activity, repo }: Omit<WorkProps, 'href'>) {
  const { translate, short, full } = useWords()
  const share = useShare()
  const { tokens } = repo
  if (!tokens.most) return null
  const parts = tokenParts(tokens, part => translate(`ai.tokens.${part}`)).filter(part => part.value > 0)
  return (
    <Panel hint="tokens" icon="chip" title={translate('ai.tokens')} note={translate('ai.tokens.text')}>
      <p className="token-range">
        {short(tokens.least) !== short(tokens.most) && (
          <>
            <b className="figure">{short(tokens.least)}</b>
            <span>{translate('ai.to')}</span>
          </>
        )}
        <b className="figure">{short(tokens.most)}</b>
      </p>
      <StackBar parts={parts} says={(part, size) => `${part.label}: ${full(part.value)}, ${share(size)}`} />
      <dl className="token-parts">
        {parts.map(part => (
          <div key={part.key}>
            <dt>
              <i className={`dot ${part.hue}`} />
              {part.label}
            </dt>
            <dd>{short(part.value)}</dd>
          </div>
        ))}
      </dl>
      <p className="note">
        {translate('ai.tokens.how', {
          question: full(activity.guess.perQuestion),
          helper: full(activity.guess.perHelper),
          chars: activity.guess.charsPerToken,
        })}
      </p>
    </Panel>
  )
}

function Rules({ rules }: { rules: readonly Rule[] }) {
  const { translate } = useWords()
  const [missed, kept] = [rules.filter(rule => !rule.kept), rules.filter(rule => rule.kept)]
  if (!rules.length) return null
  return (
    <Panel wide hint="kept" icon="rule" title={translate('ai.rules')} note={translate('ai.rules.text')}>
      <div className="kept-missed">
        <section className="fail">
          <h3>
            <Icon name="s-fail" />
            {translate('ai.missed.n', { n: missed.length })}
          </h3>
          <ul>
            {missed.map(rule => (
              <li key={`${rule.check}${rule.name}`}>
                <b>{rule.name}</b>
                <small>{rule.detail}</small>
              </li>
            ))}
          </ul>
        </section>
        <section className="pass">
          <h3>
            <Icon name="s-pass" />
            {translate('ai.kept.n', { n: kept.length })}
          </h3>
          <ul>
            {kept.map(rule => (
              <li key={`${rule.check}${rule.name}`}>
                <b>{rule.name}</b>
                <small>{rule.detail}</small>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Panel>
  )
}

function WrongClaims({ repo, href }: Pick<WorkProps, 'repo' | 'href'>) {
  const { translate, digits } = useWords()
  const [all, setAll] = useState(false)
  const { claims } = repo
  if (!claims.checked) return null
  const shown = all ? claims.list : claims.list.slice(0, FIRST_CLAIMS)
  return (
    <Panel wide hint="claims" icon="target" title={translate('ai.wrong')} note={translate('ai.wrong.text', { n: claims.documents })}>
      {!claims.wrong && <p className="all-right">{translate('ai.wrong.none', { n: claims.checked })}</p>}
      <ul className="claims">
        {shown.map(claim => (
          <li key={`${claim.file}:${claim.line}:${claim.said}`}>
            <span className="proof files" data-tip={translate(`ai.claim.${claim.kind}`)}>
              <Icon name={CLAIM_ICON[claim.kind]} />
            </span>
            <code>{claim.said}</code>
            <Link href={href(fileAt(repo, claim.file, String(claim.line)))}>
              {claim.file}:{digits(claim.line)}
            </Link>
          </li>
        ))}
      </ul>
      {claims.list.length > FIRST_CLAIMS && (
        <Button
          look="quiet"
          icon={all ? 'close' : 'down'}
          data-testid="learner-claims-all"
          onClick={() => {
            setAll(!all)
          }}
        >
          {translate(all ? 'ai.wrong.less' : 'ai.wrong.all', { n: claims.list.length })}
        </Button>
      )}
      <p className="note">{translate('ai.wrong.limit')}</p>
    </Panel>
  )
}

export default function LearnerAi({ learner, branch, href }: { learner: Learner; branch: string; href: Href }) {
  const { translate, lang, site } = useWords()
  const activity = use(ask('activity', lang))
  const whole = activity.learners[learner.id]
  const repo = (branch && isRead(whole) ? use(askWork(learner.id, branch)) : null) ?? whole
  if (!isRead(repo))
    return (
      <Empty icon="spark" title={translate(emptyWord(repo, learner.lock))}>
        <Waiting activity={activity} learners={[learner]} />
      </Empty>
    )
  const rules = rulesOf(learner, site.instructions)
  return (
    <div className="activity">
      <Facts repo={repo} rules={rules} />
      <div className="act-grid ai-tab">
        <LearnerWays activity={activity} repo={repo} href={href} />
        <StageRoad repo={repo} href={href} />
        <Tools activity={activity} repo={repo} href={href} />
        <Talk rows={[{ learner, repo }]} />
        <Boxes repo={repo} href={href} />
        <Papers rows={[{ learner, repo }]} />
        <Spent repo={repo} />
        <TokenGuess activity={activity} repo={repo} />
        <Rules rules={rules} />
        <WrongClaims repo={repo} href={href} />
      </div>
      <p className="note">{translate(activity.minutes ? 'act.source' : 'act.source.asked', { n: activity.minutes })}</p>
    </div>
  )
}
