// The charts that place learners on a scale or a shape.
import { average, bandsOf, markOf, meanOf, toneOf } from '@/lib/results'
import type { Learner } from '@/lib/dto'
import { useWidth } from '@/lib/width'
import { useWords } from '@/lib/words'
import { Avatar } from '@/components/ui/avatar'
import type { ChartProps } from '@/modules/results/components/ChartPart'
import { Panel } from '@/components/charts/panel'

const DOT = 36

/* Each dot takes the lowest row where it does not touch a dot already placed. */
function rowsOf(learners: Learner[], width: number): Map<string, number> {
  const taken: number[][] = []
  const rows = new Map<string, number>()
  for (const learner of [...learners].sort((one, two) => one.percent - two.percent)) {
    const x = (learner.percent / 100) * width
    let row = 0
    while (taken[row]?.some(other => Math.abs(other - x) < DOT + 4)) row += 1
    ;(taken[row] ??= []).push(x)
    rows.set(learner.id, row)
  }
  return rows
}

export function Strip({ module, open, onOpen }: ChartProps) {
  const { t, num, digits } = useWords()
  const [field, width] = useWidth<HTMLDivElement>()
  const { learners } = module
  const rows = rowsOf(learners, Math.max(200, width))
  const bands = bandsOf(module).reverse()
  const mean = meanOf(learners)
  return (
    <Panel id="standing" icon="trend" wide title={t('chart.strip')} note={t('chart.strip.text')}>
      <div className="strip" ref={field} style={{ '--rows': Math.max(0, ...rows.values()) + 1 }}>
        {bands.map((band, at) => (
          <span
            key={band.title}
            className={`zone ${toneOf(band.tone)}`}
            style={{ left: `${band.min}%`, width: `${(bands[at + 1]?.min ?? 100) - band.min}%` }}
          >
            <small>{band.title}</small>
          </span>
        ))}
        {learners.length > 0 && (
          <span className="mean" style={{ left: `${mean}%` }}>
            <small>{t('average.n', { n: mean })}</small>
          </span>
        )}
        {learners.map(learner => {
          const says = `${learner.name}: ${num(learner.percent)}%, ${learner.band}`
          return (
            <button
              key={learner.id}
              type="button"
              className={learner.passed ? 'yes' : ''}
              aria-current={open === learner.id || undefined}
              data-tip={says}
              aria-label={says}
              data-testid="results-strip-dot"
              style={{ left: `${learner.percent}%`, '--row': rows.get(learner.id) }}
              onClick={() => {
                onOpen(learner.id)
              }}
            >
              <Avatar name={learner.name} repo={learner.repo} />
            </button>
          )
        })}
      </div>
      <p className="axis" aria-hidden="true">
        {[0, 25, 50, 75, 100].map(value => (
          <span key={value}>{digits(value)}%</span>
        ))}
      </p>
    </Panel>
  )
}

const RADIUS = 104

function point(at: number, count: number, value: number): [number, number] {
  const angle = (Math.PI * 2 * at) / count - Math.PI / 2
  return [Math.cos(angle) * RADIUS * value, Math.sin(angle) * RADIUS * value]
}

const shapeOf = (values: number[]) =>
  values
    .map((value, at) =>
      point(at, values.length, value)
        .map(part => part.toFixed(1))
        .join(','),
    )
    .join(' ')

export function Shape({ module, open }: ChartProps) {
  const { t, num } = useWords()
  const { items } = module.scoring
  if (items.length < 3) return null
  const learner = module.learners.find(one => one.id === open)
  const group = items.map(item =>
    average(
      module.learners.map(one => markOf(module, one, item.key)).filter(mark => mark.status !== 'na'),
      mark => mark.share,
    ),
  )
  const mine = learner && items.map(item => markOf(module, learner, item.key).share)
  return (
    <Panel icon="map" title={t('chart.shape')} note={learner ? t('chart.shape.with', { name: learner.name }) : t('chart.shape.text')}>
      <svg
        className="radar"
        viewBox="-190 -140 380 280"
        role="img"
        aria-label={items.map((item, at) => `${item.title} ${num((group[at] ?? 0) * 100)}%`).join(', ')}
      >
        {[0.25, 0.5, 0.75, 1].map(level => (
          <polygon key={level} className="web" points={shapeOf(items.map(() => level))} />
        ))}
        <polygon className={mine ? 'group quiet' : 'group'} points={shapeOf(group)} />
        {mine && <polygon className="mine" points={shapeOf(mine)} />}
        {items.map((item, at) => {
          const [x, y] = point(at, items.length, 1.13)
          const [dotX, dotY] = point(at, items.length, (mine ?? group)[at] ?? 0)
          return (
            <g key={item.key}>
              <text x={x} y={y} dominantBaseline="middle" textAnchor={Math.abs(x) < 8 ? 'middle' : x > 0 ? 'start' : 'end'}>
                {item.short ?? item.title}
              </text>
              <circle
                className={mine ? 'mine' : 'group'}
                cx={dotX}
                cy={dotY}
                r="4"
                data-tip={`${item.title}: ${num(((mine ?? group)[at] ?? 0) * 100)}%`}
              />
            </g>
          )
        })}
      </svg>
    </Panel>
  )
}
