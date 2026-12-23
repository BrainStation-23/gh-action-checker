// Charts of the whole module, drawn from its scoring rules. A part of a chart is a button that filters the table.
import { groupBy } from '@/lib/group'
import { memo } from 'react'
import { isJoined } from '@/lib/joined'
import {
  average,
  BAND_ICON,
  bandsOf,
  bucketOf,
  categoryOf,
  itemIcon,
  levelsOf,
  markOf,
  meanOf,
  statusWord,
  toneOf,
  weighed,
} from '@/lib/results'
import { techLook } from '@/lib/tech'
import type { Status } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { guarded } from '@/components/ui/safe'
import { spreadLabel } from '@/modules/results/lib/state'
import { Part, type ChartProps } from '@/modules/results/components/ChartPart'
import { Panel } from '@/components/charts/panel'
import { RingParts } from '@/components/charts/RingParts'
import { BuiltWith } from '@/modules/results/components/BuiltWith'
import { Strip, Shape } from '@/modules/results/components/Plots'

function ItemsCard({ module, onFilter }: ChartProps) {
  const { t, num, digits, site } = useWords()
  const order = Object.keys(module.scoring.statuses) as Status[]
  const { learners } = module
  return (
    <Panel id="scored" icon="list" wide title={t(isJoined(module) ? 'chart.modules' : 'chart.items')} note={t('chart.items.text')}>
      <ul className="bars">
        {module.scoring.items.map(item => {
          const kind = categoryOf(module, item.category)
          const marks = learners.map(learner => markOf(module, learner, item.key))
          const ran = marks.some(mark => mark.status !== 'na')
          return (
            <li key={item.key}>
              <p>
                <Icon name={itemIcon(site, item.key)} />
                <b>{item.title}</b>
                {!isJoined(module) && <small className={toneOf(kind.tone)}>{kind.title}</small>}
              </p>
              <div className="bar">
                {order.map(status => {
                  const count = marks.filter(mark => mark.status === status).length
                  return (
                    count > 0 && (
                      <Part
                        key={status}
                        className={status}
                        count={count}
                        testid={`chart-${item.key}-${status}`}
                        style={{ flexGrow: count }}
                        tip={`${item.title}, ${statusWord(module, status)}: ${t('learners.n', { n: count })}`}
                        onPick={() => {
                          onFilter({ mark: `${item.key}:${status}` })
                        }}
                      >
                        <Rolling text={digits(count)} />
                      </Part>
                    )
                  )
                })}
              </div>
              <p className="end">
                <b>
                  <Rolling text={ran ? num(average(weighed(marks), mark => mark.earned)) : '-'} />
                </b>
                <small>/ {num(item.marks)}</small>
              </p>
            </li>
          )
        })}
      </ul>
      <p className="legend">
        {order.map(status => (
          <span key={status}>
            <i className={status} />
            {statusWord(module, status)}
          </span>
        ))}
      </p>
    </Panel>
  )
}
const Items = guarded({ id: 'scored', icon: 'list', title: 'chart.items', wide: true }, ItemsCard)

function SpreadCard({ module, onFilter }: ChartProps) {
  const words = useWords()
  const { t, digits, site } = words
  const groups = site.spread.map((_, at) => module.learners.filter(learner => bucketOf(site, learner) === at))
  const tallest = Math.max(1, ...groups.map(group => group.length))
  return (
    <Panel id="spread" icon="results" title={t('chart.spread')} note={t('chart.spread.text')}>
      <div className="columns">
        {groups.map((group, at) => {
          const yes = group.filter(learner => learner.passed).length
          const label = spreadLabel(words, at)
          return (
            <Part
              key={at}
              count={group.length}
              testid={`chart-spread-${at}`}
              tip={`${label}: ${t('learners.n', { n: group.length })}, ${t('passed.n', { n: yes })}`}
              onPick={() => {
                onFilter({ bucket: String(at) })
              }}
            >
              <span className="col">
                <b>
                  <Rolling text={digits(group.length)} />
                </b>
                {yes < group.length && <i className="fail" style={{ height: `${((group.length - yes) / tallest) * 80}%` }} />}
                {yes > 0 && <i className="pass" style={{ height: `${(yes / tallest) * 80}%` }} />}
              </span>
              <small>{label}</small>
            </Part>
          )
        })}
      </div>
      <p className="legend">
        <span>
          <i className="pass" />
          {t('passed')}
        </span>
        <span>
          <i className="fail" />
          {t('notyet')}
        </span>
      </p>
    </Panel>
  )
}
const Spread = guarded({ id: 'spread', icon: 'results', title: 'chart.spread' }, SpreadCard)

function BandsCard({ module, onFilter }: ChartProps) {
  const { t, digits } = useWords()
  const list = bandsOf(module).map((band, at) => ({
    ...band,
    at,
    count: module.learners.filter(learner => learner.band === band.title).length,
  }))
  const all = module.learners.length || 1
  return (
    <Panel hint="bands" icon="medal" title={t('chart.bands')} note={t('chart.bands.text')}>
      <div className="bands-chart">
        <RingParts
          parts={list
            .filter(band => band.count)
            .map(band => ({
              key: band.title,
              share: band.count / all,
              hue: 'var(--fill)',
              className: toneOf(band.tone),
              card: { title: band.title, value: t('learners.n', { n: band.count }), tone: toneOf(band.tone) },
            }))}
        >
          <b>
            <Rolling text={digits(module.learners.length)} />
          </b>
          <small>{t('learners')}</small>
        </RingParts>
        <ul>
          {list.map(band => (
            <li key={band.title}>
              <Part
                className={toneOf(band.tone)}
                count={band.count}
                testid={`chart-band-${band.at}`}
                tip={`${band.title}: ${t('learners.n', { n: band.count })}`}
                onPick={() => {
                  onFilter({ band: String(band.at) })
                }}
              >
                <Icon name={BAND_ICON[band.tone ?? 'grey']} />
                <span>{band.title}</span>
                <small>{digits(band.min)}%+</small>
                <b>
                  <Rolling text={digits(band.count)} />
                </b>
              </Part>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  )
}
const Bands = guarded({ id: 'bands', icon: 'medal', title: 'chart.bands' }, BandsCard)

function LevelsCard({ module, onFilter }: ChartProps) {
  const { t, num } = useWords()
  const levels = levelsOf(module)
  if (!levels.length) return null
  return (
    <Panel hint="levels" icon="level-3" title={t('chart.levels')} note={t('chart.levels.text')}>
      <ul className="bars slim">
        {levels.map((level, at) => {
          const inside = module.learners.filter(learner => learner.level === level)
          const mean = meanOf(inside)
          const passed = t('place.passed', { a: inside.filter(learner => learner.passed).length, b: inside.length })
          return (
            <li key={level}>
              <p>
                <Icon name={`level-${Math.min(3, at + 1)}`} />
                <b>{level}</b>
                <small>{passed}</small>
              </p>
              <div className="bar">
                <Part
                  className="tone-blue"
                  count={inside.length}
                  testid={`chart-level-${at}`}
                  style={{ flexBasis: `${mean}%` }}
                  tip={`${level}: ${t('average.n', { n: mean })}, ${passed}`}
                  onPick={() => {
                    onFilter({ level: String(at) })
                  }}
                />
              </div>
              <p className="end">
                <b>
                  <Rolling text={inside.length ? `${num(mean)}%` : '-'} />
                </b>
              </p>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
const Levels = guarded({ id: 'levels', icon: 'level-3', title: 'chart.levels' }, LevelsCard)

function StacksCard({ module, onFilter }: ChartProps) {
  const { t, num, digits, site } = useWords()
  const runs = groupBy(
    module.learners
      .flatMap(learner => learner.checks.test?.items ?? [])
      .flatMap(part => (part.stack ?? '').split(', ').map(stack => ({ ...part, stack }))),
    part => part.stack,
  )
  return (
    <Panel id="stacks" icon="it-test" title={t('chart.stacks')} note={t('chart.stacks.text')}>
      {runs.size === 0 ? (
        <p className="note">{t('chart.stacks.none')}</p>
      ) : (
        <ul className="bars slim">
          {[...runs]
            .sort(([one], [two]) => one.localeCompare(two))
            .map(([stack, parts]) => {
              const good = parts.filter(part => part.status === 'pass').length
              const covered = parts.flatMap(part => (typeof part.coverage === 'number' ? [part.coverage] : []))
              const pick = () => {
                onFilter({ stack })
              }
              const { name, icon } = techLook(site, stack)
              return (
                <li key={stack}>
                  <p>
                    <Icon name={icon} />
                    <b>{name}</b>
                    <small>{covered.length ? t('coverage.n', { n: average(covered, value => value) }) : t('coverage.none')}</small>
                  </p>
                  <div className="bar">
                    {good > 0 && (
                      <Part
                        className="pass"
                        count={good}
                        testid={`chart-stack-${stack}`}
                        style={{ flexGrow: good }}
                        tip={`${name}: ${t('runs.passed', { a: good, b: parts.length })}`}
                        onPick={pick}
                      />
                    )}
                    {good < parts.length && (
                      <Part
                        className="fail"
                        count={parts.length - good}
                        testid={`chart-stack-${stack}-failed`}
                        style={{ flexGrow: parts.length - good }}
                        tip={`${name}: ${t('runs.passed', { a: good, b: parts.length })}`}
                        onPick={pick}
                      />
                    )}
                  </div>
                  <p className="end">
                    <b>
                      <Rolling text={`${digits(good)}/${digits(parts.length)}`} />
                    </b>
                  </p>
                </li>
              )
            })}
        </ul>
      )}
      <span className="sr">{num(runs.size)}</span>
    </Panel>
  )
}
const Stacks = guarded({ id: 'stacks', icon: 'it-test', title: 'chart.stacks' }, StacksCard)

export const Charts = memo(function Charts(props: ChartProps) {
  return (
    <div className="charts">
      <Strip {...props} />
      <Items {...props} />
      <Spread {...props} />
      <Bands {...props} />
      <Levels {...props} />
      <Shape {...props} />
      <Stacks {...props} />
      <BuiltWith {...props} />
    </div>
  )
})
