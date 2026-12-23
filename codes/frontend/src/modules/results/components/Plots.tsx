// The charts that place learners on a scale or a shape.
import { callout } from '@/lib/callout'
import { average, bandsOf, bandTone, markOf, meanOf, nameParts, toneOf, weighed, isWeighed, statusWord } from '@/lib/results'
import type { Learner } from '@/lib/dto'
import { useWidth } from '@/lib/width'
import { useWords } from '@/lib/words'
import { Avatar } from '@/components/ui/avatar'
import { Rolling } from '@/components/ui/rolling'
import { guarded } from '@/components/ui/safe'
import type { ChartProps } from '@/modules/results/components/ChartPart'
import { Panel } from '@/components/charts/panel'
import { Radar } from '@/components/charts/Radar'

/** What a face takes with its name under it, and alone: with more learners than this the callout has the names. */
const [NAMED, DOT] = [110, 40]
const MOST_NAMES = 24

/* Each dot takes the lowest row where it does not touch a dot already placed. */
function rowsOf(learners: Learner[], width: number, room: number): Map<string, number> {
  const taken: number[][] = []
  const rows = new Map<string, number>()
  for (const learner of [...learners].sort((one, two) => one.percent - two.percent)) {
    const x = (learner.percent / 100) * width
    let row = 0
    while (taken[row]?.some(other => Math.abs(other - x) < room)) row += 1
    taken[row] = [...(taken[row] ?? []), x]
    rows.set(learner.id, row)
  }
  return rows
}

function StripCard({ module, open, onOpen }: ChartProps) {
  const { t, num, digits } = useWords()
  const [field, width] = useWidth<HTMLDivElement>()
  const { learners } = module
  const named = learners.length <= MOST_NAMES
  const rows = rowsOf(learners, Math.max(200, width), named ? NAMED : DOT)
  const bands = bandsOf(module).reverse()
  const mean = meanOf(learners)
  return (
    <Panel id="standing" icon="trend" wide title={t('chart.strip')} note={t('chart.strip.text')}>
      <div className="stands" ref={field} data-named={named} style={{ '--rows': Math.max(0, ...rows.values()) + 1 }}>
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
            <small>
              <Rolling text={t('average.n', { n: mean })} />
            </small>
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
              {...callout({
                title: nameParts(learner.name).name,
                value: `${num(learner.percent)}%`,
                note: learner.band,
                tone: bandTone(module, learner.band),
                share: learner.percent / 100,
              })}
              aria-label={says}
              data-testid="results-strip-dot"
              style={{ left: `${learner.percent}%`, '--row': rows.get(learner.id) }}
              onClick={() => {
                onOpen(learner.id)
              }}
            >
              <Avatar name={learner.name} repo={learner.repo} />
              {named && <small>{nameParts(learner.name).name}</small>}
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
export const Strip = guarded({ id: 'standing', icon: 'trend', title: 'chart.strip', wide: true }, StripCard)

function ShapeCard({ module, open }: ChartProps) {
  const { t, num } = useWords()
  const { items } = module.scoring
  if (items.length < 3) return null
  const learner = module.learners.find(one => one.id === open)
  const group = items.map(item => average(weighed(module.learners.map(one => markOf(module, one, item.key))), mark => mark.share))
  const text = (share: number) => `${num(share * 100)}%`
  const marks = learner && items.map(item => markOf(module, learner, item.key))
  const says = (share: number, at: number) => {
    const mark = marks?.[at]
    return mark && !isWeighed(mark) ? statusWord(module, mark.status) : text(share)
  }
  const all = { key: 'group', label: t('chart.mean'), hue: 'var(--blue)', quiet: !!marks, shares: group, text }
  const shares = marks?.map(mark => mark.share)
  const one = learner && shares && { key: 'picked', label: nameParts(learner.name).name, hue: 'var(--chart-1)', shares, text: says }
  return (
    <Panel
      hint="shape"
      icon="map"
      title={t('chart.shape')}
      note={learner ? t('chart.shape.with', { name: learner.name }) : t('chart.shape.text')}
    >
      <Radar
        label={items.map((item, at) => `${item.title} ${text(group[at] ?? 0)}`).join(', ')}
        axes={items.map(item => ({ key: item.key, label: item.title, says: item.title }))}
        series={one ? [all, one] : [all]}
      />
    </Panel>
  )
}
export const Shape = guarded({ id: 'shape', icon: 'map', title: 'chart.shape' }, ShapeCard)
