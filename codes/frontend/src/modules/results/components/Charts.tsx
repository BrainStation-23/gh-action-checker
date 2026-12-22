// Charts of the whole module, drawn from its scoring rules. A part of a chart is a button that filters the table.
import { memo } from 'react'
import { average, bandsOf, bucketOf, categoryOf, itemIcon, levelsOf, markOf, meanOf, stackName, statusWord, toneOf } from '@/lib/results'
import type { Status } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Icon } from '@/components/ui/icon'
import { Mark } from '@/components/ui/select'
import { spreadLabel } from '@/modules/results/lib/state'
import { Part, type ChartProps } from '@/modules/results/components/ChartPart'
import { Panel } from '@/components/charts/panel'
import { Strip, Shape } from '@/modules/results/components/Plots'

function Items({ module, onFilter }: ChartProps) {
  const { t, num, digits, site } = useWords()
  const order = Object.keys(module.scoring.statuses) as Status[]
  const { learners } = module
  return (
    <Panel id="scored" icon="list" wide title={t('chart.items')} note={t('chart.items.text')}>
      <ul className="bars">
        {module.scoring.items.map(item => {
          const kind = categoryOf(module, item.category)
          const marks = learners.map(learner => markOf(module, learner, item.key))
          const counted = marks.filter(mark => mark.status !== 'na')
          return (
            <li key={item.key}>
              <p>
                <Icon name={itemIcon(site, item.key)} />
                <b>{item.title}</b>
                <small className={toneOf(kind.tone)}>{kind.title}</small>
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
                        {digits(count)}
                      </Part>
                    )
                  )
                })}
              </div>
              <p className="end">
                <b>{counted.length ? num(average(counted, mark => mark.earned)) : '-'}</b>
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

function Spread({ module, onFilter }: ChartProps) {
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
                <b>{digits(group.length)}</b>
                <i className="fail" style={{ height: `${((group.length - yes) / tallest) * 80}%` }} />
                <i className="pass" style={{ height: `${(yes / tallest) * 80}%` }} />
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

function Bands({ module, onFilter }: ChartProps) {
  const { t, digits } = useWords()
  const list = bandsOf(module).map((band, at) => ({
    ...band,
    at,
    count: module.learners.filter(learner => learner.band === band.title).length,
  }))
  const all = module.learners.length || 1
  let from = 0
  return (
    <Panel icon="medal" title={t('chart.bands')} note={t('chart.bands.text')}>
      <div className="bands-chart">
        <div className="dial">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            {list
              .filter(band => band.count)
              .map(band => {
                const share = band.count / all
                const arc = (
                  <circle
                    key={band.title}
                    className={toneOf(band.tone)}
                    cx="60"
                    cy="60"
                    r="50"
                    pathLength="1"
                    strokeDasharray={`${Math.max(0.002, share - (share < 1 ? 0.012 : 0))} 1`}
                    strokeDashoffset={-from}
                  />
                )
                from += share
                return arc
              })}
          </svg>
          <p>
            <b>{digits(module.learners.length)}</b>
            <small>{t('learners')}</small>
          </p>
        </div>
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
                <i />
                <span>{band.title}</span>
                <small>{digits(band.min)}%+</small>
                <b>{digits(band.count)}</b>
              </Part>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  )
}

function Levels({ module, onFilter }: ChartProps) {
  const { t, num } = useWords()
  const levels = levelsOf(module)
  if (!levels.length) return null
  return (
    <Panel icon="level-3" title={t('chart.levels')} note={t('chart.levels.text')}>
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
                <b>{inside.length ? `${num(mean)}%` : '-'}</b>
              </p>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function Stacks({ module, onFilter }: ChartProps) {
  const { t, num, digits, site } = useWords()
  const runs = Map.groupBy(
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
              const name = stackName(site, stack)
              return (
                <li key={stack}>
                  <p>
                    <Mark option={{ value: stack, label: name, image: `/stacks/${stack}.svg` }} />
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
                      {digits(good)}/{digits(parts.length)}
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
    </div>
  )
})
