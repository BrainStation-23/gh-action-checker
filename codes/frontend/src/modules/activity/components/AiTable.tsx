// The work with AI in every repo on one table, so two repos can be compared line by line.
import { Panel } from '@/components/charts/panel'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { WorkTags } from '@/components/ui/work-tags'
import { nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import type { Activity } from '@/lib/dto'
import { useOnlyWith } from '@/lib/scope'
import { useShuffle } from '@/lib/shuffle'
import { useWords } from '@/lib/words'
import { useShare } from '@/modules/activity/components/Panels'
import { usePrice } from '@/modules/activity/components/Spent'
import { StrengthMark } from '@/modules/activity/components/Ways'
import type { Row } from '@/modules/activity/lib/activity'
import { keptOf, rangeOf, rulesOf } from '@/modules/activity/lib/ai'

const HEADS = [
  { key: 'ai.tools', icon: 'spark', term: '' },
  { key: 'ai.models', icon: 'chip', term: 'model' },
  { key: 'ai.sureness', icon: 'search', term: '' },
  { key: 'ai.signed', icon: 'commit', term: 'signed' },
  { key: 'ai.asked', icon: 'chat', term: 'prompt' },
  { key: 'ai.staged', icon: 'route', term: '' },
  { key: 'ai.ticked', icon: 'list', term: '' },
  { key: 'ai.tokens', icon: 'sigma', term: 'token' },
  { key: 'ai.spent.short', icon: 'paper', term: 'token' },
  { key: 'ai.followed', icon: 'rule', term: 'instructions' },
  { key: 'ai.wrong.short', icon: 'target', term: 'hallucination' },
] as const

/** An empty cell says what was looked for. */
const None = ({ children }: { children: string }) => <small className="cell-none">{children}</small>

/** A part of a whole in a cell: the two numbers and a thin bar. */
function PartOf({ some, all, hue, none }: { some: number; all: number; hue: string; none: string }) {
  const { t, full } = useWords()
  if (!all)
    return (
      <td>
        <None>{t(none)}</None>
      </td>
    )
  return (
    <td>
      {t('of', { a: full(some), b: full(all) })}
      <i className="thin cell-meter" style={{ '--v': some / all, '--b': hue }} />
    </td>
  )
}

function Line({ activity, row: { learner, repo }, most }: { activity: Activity; row: Row; most: number }) {
  const { t, full, short, site } = useWords()
  const [share, price] = [useShare(), usePrice()]
  const onlyWith = useOnlyWith()
  const { claims, tokens, log, boxes, spent, surest } = repo
  const [road] = repo.stages
  const rules = rulesOf(learner, site.instructions)
  const signed = repo.commits ? repo.signed / repo.commits : 0
  const models = repo.models.filter(model => model.source !== 'mention').map(model => model.model)
  return (
    <tr data-row={learner.id}>
      <th scope="row">
        <Link href={`/learner/${learner.id}?tab=ai`} data-testid={`activity-ai-row-${learner.id}`}>
          <Avatar name={learner.name} repo={learner.repo} size="sm" />
          <span>{nameParts(learner.name).name}</span>
        </Link>
        <div className="whose-tags">
          <WorkTags learner={learner} linkTo={onlyWith} from="activity-ai" repo />
        </div>
      </th>
      <td>
        <span className="cell-tools">
          {activity.tools.map(tool => {
            const use = repo.tools.find(one => one.key === tool.key)
            return (
              use && (
                <span key={tool.key} data-term={tool.key} data-strength={use.strength} tabIndex={0}>
                  <Icon name={tool.icon} className="tool" />
                  {use.strength === 'hint' ? `${tool.name}, ${t('ai.table.hint')}` : tool.name}
                </span>
              )
            )
          })}
        </span>
      </td>
      <td>{models.length ? [...new Set(models)].map(model => <p key={model}>{model}</p>) : <None>{t('ai.models.unnamed')}</None>}</td>
      <td>{surest ? <StrengthMark strength={surest} /> : <None>{t('act.none')}</None>}</td>
      <td>
        {share(signed)}
        <i className="thin cell-meter" style={{ '--v': signed, '--b': 'var(--dawn)' }} />
      </td>
      <td>{log.entries ? full(log.asked) : <None>{t('ai.table.unlogged')}</None>}</td>
      <PartOf some={road?.done ?? 0} all={road?.of ?? 0} hue="var(--tile-sky)" none="ai.road.none" />
      <PartOf some={boxes.done} all={boxes.of} hue="var(--tile-violet)" none="ai.boxes.none" />
      <td>
        {rangeOf(short, tokens)}
        <i className="thin cell-meter" style={{ '--v': tokens.most / most, '--b': 'var(--chart-4)' }} />
      </td>
      <td>
        {spent.stages ? (
          <>
            {short(spent.output)}
            <p>{price(spent.cost)}</p>
          </>
        ) : (
          <None>{t('ai.spent.none')}</None>
        )}
      </td>
      <PartOf some={keptOf(rules)} all={rules.length} hue="var(--green)" none="ai.table.unchecked" />
      <PartOf some={claims.wrong} all={claims.checked} hue="var(--red)" none="ai.table.unclaimed" />
    </tr>
  )
}

export function AiTable({ activity, rows }: { activity: Activity; rows: readonly Row[] }) {
  const { t } = useWords()
  const box = useShuffle<HTMLTableSectionElement>(rows.map(row => row.learner.id).join())
  const most = Math.max(1, ...rows.map(({ repo }) => repo.tokens.most))
  return (
    <Panel id="ai-table" wide icon="table" title={t('ai.table')} note={t('ai.table.text')}>
      <div className="scroll">
        <table className="matrix ai-table">
          <thead>
            <tr>
              <th scope="col">
                <Icon name="people" />
                {t('learner')}
              </th>
              {HEADS.map(({ key, icon, term }) => (
                <th key={key} scope="col">
                  <Icon name={icon} />
                  <span className={term && 'term'} data-term={term || undefined} tabIndex={term ? 0 : undefined}>
                    {t(key)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody ref={box}>
            {rows.map(row => (
              <Line key={row.learner.id} activity={activity} row={row} most={most} />
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
