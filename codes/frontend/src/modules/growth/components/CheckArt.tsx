// The pictures of the six signs.
import { callout } from '@/lib/callout'
import { curveOf, underOf, type Point } from '@/lib/curve'
import type { GrowthStep, Tally } from '@/lib/dto'
import { Icon } from '@/components/ui/icon'
import { measured } from '@/lib/measured'
import { useWords } from '@/lib/words'
import { columnsOf, daysOf, keptOf, pairsOf, papersOf, sizesOf } from '@/modules/growth/lib/checks'

export interface ArtProps {
  steps: readonly GrowthStep[]
  tally: Tally
}

/** Every commit as a column of the lines it added. */
export function StepsArt({ steps }: ArtProps) {
  const { translate, full, clock } = useWords()
  const columns = columnsOf(steps)
  return (
    <ul className="art art-steps" {...measured({ n: columns.length })}>
      {columns.map(({ key, steps: list, up, top }, index) => {
        const [first] = list
        const most = Math.max(...list.map(step => step.added))
        const title = list.length > 1 ? translate('act.commits.n', { n: list.length }) : (first?.title ?? '')
        return (
          <li
            key={key}
            data-top={top || undefined}
            {...callout({ title, value: `+${full(most)}`, note: first ? clock(first.at) : '', icon: 'commit' })}
          >
            <i {...measured({ v: up, i: index })} />
          </li>
        )
      })}
    </ul>
  )
}

/** Commits by size, five glasses side by side. */
export function SizesArt({ steps, tally }: ArtProps) {
  const { translate, digits } = useWords()
  const sizes = sizesOf(steps, tally)
  const most = Math.max(1, ...sizes.map(one => one.count))
  return (
    <ul className="art art-sizes" data-counts="commit">
      {sizes.map(({ size, count, small }, index) => (
        <li key={size} data-on={small || undefined}>
          <b>{digits(count)}</b>
          <i {...measured({ v: count / most, i: index })} />
          <small>{translate(`act.size.${size}`)}</small>
        </li>
      ))}
    </ul>
  )
}

/** With more days than this none has its number under it. */
const NAMED = 16
/** A glass for every day from the first commit to the last. */
export function DaysArt({ steps }: ArtProps) {
  const { translate, date, digits } = useWords()
  const cells = daysOf(steps)
  const most = Math.max(1, ...cells.map(cell => cell.count))
  return (
    <ul className="art art-days" {...measured({ n: cells.length })}>
      {cells.map(({ days, count }, index) => {
        const [first = '', last = first] = [days[0], days.at(-1)]
        const title = [...new Set([first, last])].map(day => date(day, 'short')).join(' – ')
        return (
          <li
            key={first}
            data-on={count > 0 || undefined}
            {...callout({ title, value: translate('act.commits.n', { n: count }), icon: 'calendar' })}
          >
            <i {...measured({ v: count / most, i: index })} />
            {cells.length <= NAMED && <small data-counts="date">{digits(Number(first.slice(8)))}</small>}
          </li>
        )
      })}
    </ul>
  )
}

/** The code commits, each filled when tests came with it. */
export function TestsArt({ steps }: ArtProps) {
  const { translate } = useWords()
  const pairs = pairsOf(steps)
  return (
    <ul className="art art-tests" {...measured({ n: pairs.length })}>
      {pairs.map(({ key, count, tested }, index) => (
        <li
          key={key}
          {...callout({
            title: translate('grow.coded', { n: count }),
            value: translate('grow.tested', { a: tested, b: count }),
            icon: 'it-test',
          })}
        >
          <i {...measured({ v: tested / count, i: index })} />
        </li>
      ))}
    </ul>
  )
}

const [WIDE, TALL] = [300, 92]
/** What has added up over the commits, as an area. */
function areaOf(values: readonly number[], most: number): string {
  const step = WIDE / Math.max(1, values.length)
  const points: Point[] = [[0, TALL], ...values.map((value, index): Point => [(index + 1) * step, TALL - (value / most) * (TALL - 4)])]
  return underOf(curveOf(points), points, TALL)
}

/** Document lines as they were written, and where the code began. */
export function PapersArt({ steps }: ArtProps) {
  const { translate, clock } = useWords()
  const { written, code } = papersOf(steps)
  const from = Math.max(0, code) / steps.length
  const began = steps[code]
  return (
    <div className="art art-papers" {...measured({ from })}>
      <svg viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={areaOf(written, Math.max(1, written.at(-1) ?? 1))} />
      </svg>
      <span
        {...callout({
          title: translate('grow.codestart'),
          value: began ? clock(began.at) : '',
          note: began?.title ?? '',
          icon: 'code',
          hue: 'hue-chart-1',
        })}
      >
        <Icon name="code" />
      </span>
    </div>
  )
}

/** Everything ever added, and what of it stood. */
export function KeptArt({ steps }: ArtProps) {
  const { translate } = useWords()
  const { added, stands } = keptOf(steps)
  const most = Math.max(1, added.at(-1) ?? 1, ...stands)
  return (
    <div className="art art-kept">
      <svg viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={areaOf(added, most)} />
        <path d={areaOf(stands, most)} />
      </svg>
      <p>
        <span>{translate('grow.kept.all')}</span>
        <span>{translate('grow.kept.now')}</span>
      </p>
    </div>
  )
}
