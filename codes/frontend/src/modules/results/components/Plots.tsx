// The charts that place learners on a scale or a shape.
import { callout } from '@/lib/callout'
import { measured } from '@/lib/measured'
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
  const { translate, num, digits } = useWords()
  const [field, width] = useWidth<HTMLDivElement>()
  const { learners } = module
  const named = learners.length <= MOST_NAMES
  const rows = rowsOf(learners, Math.max(200, width), named ? NAMED : DOT)
  const bands = bandsOf(module).reverse()
  const mean = meanOf(learners)
  return (
    <Panel id="standing" icon="trend" wide title={translate('chart.strip')} note={translate('chart.strip.text')}>
      <div className="stands" ref={field} data-named={named} {...measured({ rows: Math.max(0, ...rows.values()) + 1 })}>
        {bands.map((band, index) => (
          <span
            key={band.title}
            className={`zone ${toneOf(band.tone)} pc-left pc-wide`}
            {...measured({ left: band.min, breadth: (bands[index + 1]?.min ?? 100) - band.min })}
          >
            <small>{band.title}</small>
          </span>
        ))}
        {learners.length > 0 && (
          <span className="mean pc-left" {...measured({ left: mean })}>
            <small>
              <Rolling text={translate('average.n', { n: mean })} />
            </small>
          </span>
        )}
        {learners.map(learner => {
          const says = `${learner.name}: ${num(learner.percent)}%, ${learner.band}`
          return (
            <button
              key={learner.id}
              type="button"
              className={`${learner.passed ? 'yes' : ''} pc-left`}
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
              {...measured({ left: learner.percent, row: rows.get(learner.id) })}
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
  const { translate, num } = useWords()
  const { items } = module.scoring
  if (items.length < 3) return null
  const learner = module.learners.find(one => one.id === open)
  const group = items.map(item => average(weighed(module.learners.map(one => markOf(module, one, item.key))), mark => mark.share))
  const text = (share: number) => `${num(share * 100)}%`
  const marks = learner && items.map(item => markOf(module, learner, item.key))
  const says = (share: number, index: number) => {
    const mark = marks?.[index]
    return mark && !isWeighed(mark) ? statusWord(module, mark.status) : text(share)
  }
  const all = { key: 'group', label: translate('chart.mean'), hue: 'hue-blue', quiet: !!marks, shares: group, text }
  const shares = marks?.map(mark => mark.share)
  const one = learner && shares && { key: 'picked', label: nameParts(learner.name).name, hue: 'hue-chart-1', shares, text: says }
  return (
    <Panel
      hint="shape"
      icon="map"
      title={translate('chart.shape')}
      note={learner ? translate('chart.shape.with', { name: learner.name }) : translate('chart.shape.text')}
    >
      <Radar
        label={items.map((item, index) => `${item.title} ${text(group[index] ?? 0)}`).join(', ')}
        axes={items.map(item => ({ key: item.key, label: item.title, says: item.title }))}
        series={one ? [all, one] : [all]}
      />
    </Panel>
  )
}
export const Shape = guarded({ id: 'shape', icon: 'map', title: 'chart.shape' }, ShapeCard)
