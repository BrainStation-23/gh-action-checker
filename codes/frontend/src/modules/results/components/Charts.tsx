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
import { measured } from '@/lib/measured'
import { techLook } from '@/lib/tech'
import type { Status } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { guarded } from '@/components/ui/safe'
import { spreadLabel, spreadMarks } from '@/modules/results/lib/state'
import { Part, type ChartProps } from '@/modules/results/components/ChartPart'
import { Panel } from '@/components/charts/panel'
import { RingParts } from '@/components/charts/RingParts'
import { BuiltWith } from '@/modules/results/components/BuiltWith'
import { Strip, Shape } from '@/modules/results/components/Plots'

function ItemsCard({ module, onFilter }: ChartProps) {
  const { translate, num, digits, site } = useWords()
  const order = Object.keys(module.scoring.statuses) as Status[]
  const { learners } = module
  return (
    <Panel
      id="scored"
      icon="list"
      wide
      title={translate(isJoined(module) ? 'chart.modules' : 'chart.items')}
      note={translate('chart.items.text')}
    >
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
                        grow={count}
                        tip={`${item.title}, ${statusWord(module, status)}: ${translate('learners.n', { n: count })}`}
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
  const { translate, digits, site } = words
  const groups = site.spread.map((_, index) => module.learners.filter(learner => bucketOf(site, learner) === index))
  const tallest = Math.max(1, ...groups.map(group => group.length))
  return (
    <Panel id="spread" icon="results" title={translate('chart.spread')} note={translate('chart.spread.text')}>
      <div className="columns">
        {groups.map((group, index) => {
          const yes = group.filter(learner => learner.passed).length
          const label = spreadLabel(words, index)
          return (
            <Part
              key={index}
              count={group.length}
              testid={`chart-spread-${index}`}
              tip={`${label}: ${translate('learners.n', { n: group.length })}, ${translate('passed.n', { n: yes })}`}
              onPick={() => {
                onFilter({ marks: spreadMarks(words, index) })
              }}
            >
              <span className="col">
                <b>
                  <Rolling text={digits(group.length)} />
                </b>
                {yes < group.length && <i className="fail pc-tall" {...measured({ tall: ((group.length - yes) / tallest) * 80 })} />}
                {yes > 0 && <i className="pass pc-tall" {...measured({ tall: (yes / tallest) * 80 })} />}
              </span>
              <small>{label}</small>
            </Part>
          )
        })}
      </div>
      <p className="legend">
        <span>
          <i className="pass" />
          {translate('passed')}
        </span>
        <span>
          <i className="fail" />
          {translate('notyet')}
        </span>
      </p>
    </Panel>
  )
}
const Spread = guarded({ id: 'spread', icon: 'results', title: 'chart.spread' }, SpreadCard)

function BandsCard({ module, onFilter }: ChartProps) {
  const { translate, digits } = useWords()
  const list = bandsOf(module).map((band, index) => ({
    ...band,
    at: index,
    count: module.learners.filter(learner => learner.band === band.title).length,
  }))
  const all = module.learners.length || 1
  return (
    <Panel hint="bands" icon="medal" title={translate('chart.bands')} note={translate('chart.bands.text')}>
      <div className="bands-chart">
        <RingParts
          parts={list
            .filter(band => band.count)
            .map(band => ({
              key: band.title,
              share: band.count / all,
              hue: 'hue-fill',
              className: toneOf(band.tone),
              card: { title: band.title, value: translate('learners.n', { n: band.count }), tone: toneOf(band.tone) },
            }))}
        >
          <b>
            <Rolling text={digits(module.learners.length)} />
          </b>
          <small>{translate('learners')}</small>
        </RingParts>
        <ul>
          {list.map(band => (
            <li key={band.title}>
              <Part
                className={toneOf(band.tone)}
                count={band.count}
                testid={`chart-band-${band.at}`}
                tip={`${band.title}: ${translate('learners.n', { n: band.count })}`}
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
  const { translate, num } = useWords()
  const levels = levelsOf(module)
  if (!levels.length) return null
  return (
    <Panel hint="levels" icon="level-3" title={translate('chart.levels')} note={translate('chart.levels.text')}>
      <ul className="bars slim">
        {levels.map((level, index) => {
          const inside = module.learners.filter(learner => learner.level === level)
          const mean = meanOf(inside)
          const passed = translate('place.passed', { a: inside.filter(learner => learner.passed).length, b: inside.length })
          return (
            <li key={level}>
              <p>
                <Icon name={`level-${Math.min(3, index + 1)}`} />
                <b>{level}</b>
                <small>{passed}</small>
              </p>
              <div className="bar">
                <Part
                  className="tone-blue"
                  count={inside.length}
                  testid={`chart-level-${index}`}
                  long={mean}
                  tip={`${level}: ${translate('average.n', { n: mean })}, ${passed}`}
                  onPick={() => {
                    onFilter({ level: String(index) })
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
  const { translate, num, digits, site } = useWords()
  const runs = groupBy(
    module.learners
      .flatMap(learner => learner.checks.test?.items ?? [])
      .flatMap(part => (part.stack ?? '').split(', ').map(stack => ({ ...part, stack }))),
    part => part.stack,
  )
  return (
    <Panel id="stacks" icon="it-test" title={translate('chart.stacks')} note={translate('chart.stacks.text')}>
      {runs.size === 0 ? (
        <p className="note">{translate('chart.stacks.none')}</p>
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
                    <small>
                      {covered.length ? translate('coverage.n', { n: average(covered, value => value) }) : translate('coverage.none')}
                    </small>
                  </p>
                  <div className="bar">
                    {good > 0 && (
                      <Part
                        className="pass"
                        count={good}
                        testid={`chart-stack-${stack}`}
                        grow={good}
                        tip={`${name}: ${translate('runs.passed', { a: good, b: parts.length })}`}
                        onPick={pick}
                      />
                    )}
                    {good < parts.length && (
                      <Part
                        className="fail"
                        count={parts.length - good}
                        testid={`chart-stack-${stack}-failed`}
                        grow={parts.length - good}
                        tip={`${name}: ${translate('runs.passed', { a: good, b: parts.length })}`}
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
