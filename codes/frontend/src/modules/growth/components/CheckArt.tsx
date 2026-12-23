// The pictures of the six signs.
import { callout } from '@/lib/callout'
import { curveOf, underOf, type Point } from '@/lib/curve'
import type { GrowthStep, Tally } from '@/lib/dto'
import { Icon } from '@/components/ui/icon'
import { useWords } from '@/lib/words'
import { columnsOf, daysOf, keptOf, pairsOf, papersOf, sizesOf } from '@/modules/growth/lib/checks'

interface ArtProps {
  steps: readonly GrowthStep[]
  tally: Tally
}

/** Every commit as a column of the lines it added. */
export function StepsArt({ steps }: ArtProps) {
  const { t, full, clock } = useWords()
  const columns = columnsOf(steps)
  return (
    <ul className="art art-steps" style={{ '--n': columns.length }}>
      {columns.map(({ key, steps: list, up, top }, at) => {
        const [first] = list
        const most = Math.max(...list.map(step => step.added))
        const title = list.length > 1 ? t('act.commits.n', { n: list.length }) : (first?.title ?? '')
        return (
          <li
            key={key}
            data-top={top || undefined}
            {...callout({ title, value: `+${full(most)}`, note: first ? clock(first.at) : '', icon: 'commit' })}
          >
            <i style={{ '--v': up, '--i': at }} />
          </li>
        )
      })}
    </ul>
  )
}

/** Commits by size, five glasses side by side. */
export function SizesArt({ steps, tally }: ArtProps) {
  const { t, digits } = useWords()
  const sizes = sizesOf(steps, tally)
  const most = Math.max(1, ...sizes.map(one => one.count))
  return (
    <ul className="art art-sizes">
      {sizes.map(({ size, count, small }, at) => (
        <li key={size} data-on={small || undefined}>
          <b>{digits(count)}</b>
          <i style={{ '--v': count / most, '--i': at }} />
          <small>{t(`act.size.${size}`)}</small>
        </li>
      ))}
    </ul>
  )
}

/** With more days than this none has its number under it. */
const NAMED = 16
/** A glass for every day from the first commit to the last. */
export function DaysArt({ steps }: ArtProps) {
  const { t, date, digits } = useWords()
  const cells = daysOf(steps)
  const most = Math.max(1, ...cells.map(cell => cell.count))
  return (
    <ul className="art art-days" style={{ '--n': cells.length }}>
      {cells.map(({ days, count }, at) => {
        const [first = '', last = first] = [days[0], days.at(-1)]
        const title = [...new Set([first, last])].map(day => date(day, 'short')).join(' – ')
        return (
          <li
            key={first}
            data-on={count > 0 || undefined}
            {...callout({ title, value: t('act.commits.n', { n: count }), icon: 'calendar' })}
          >
            <i style={{ '--v': count / most, '--i': at }} />
            {cells.length <= NAMED && <small>{digits(Number(first.slice(8)))}</small>}
          </li>
        )
      })}
    </ul>
  )
}

/** The code commits, each filled when tests came with it. */
export function TestsArt({ steps }: ArtProps) {
  const { t } = useWords()
  const pairs = pairsOf(steps)
  return (
    <ul className="art art-tests" style={{ '--n': pairs.length }}>
      {pairs.map(({ key, count, tested }, at) => (
        <li
          key={key}
          {...callout({ title: t('grow.coded', { n: count }), value: t('grow.tested', { a: tested, b: count }), icon: 'it-test' })}
        >
          <i style={{ '--v': tested / count, '--i': at }} />
        </li>
      ))}
    </ul>
  )
}

const [WIDE, TALL] = [300, 92]
/** What has added up over the commits, as an area. */
function areaOf(values: readonly number[], most: number): string {
  const step = WIDE / Math.max(1, values.length)
  const points: Point[] = [[0, TALL], ...values.map((value, at): Point => [(at + 1) * step, TALL - (value / most) * (TALL - 4)])]
  return underOf(curveOf(points), points, TALL)
}

/** Document lines as they were written, and where the code began. */
export function PapersArt({ steps }: ArtProps) {
  const { t, clock } = useWords()
  const { written, code } = papersOf(steps)
  const from = Math.max(0, code) / steps.length
  const began = steps[code]
  return (
    <div className="art art-papers" style={{ '--from': from }}>
      <svg viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={areaOf(written, Math.max(1, written.at(-1) ?? 1))} />
      </svg>
      <span
        {...callout({
          title: t('grow.codestart'),
          value: began ? clock(began.at) : '',
          note: began?.title ?? '',
          icon: 'code',
          hue: 'var(--chart-1)',
        })}
      >
        <Icon name="code" />
      </span>
    </div>
  )
}

/** Everything ever added, and what of it stood. */
export function KeptArt({ steps }: ArtProps) {
  const { t } = useWords()
  const { added, stands } = keptOf(steps)
  const most = Math.max(1, added.at(-1) ?? 1, ...stands)
  return (
    <div className="art art-kept">
      <svg viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={areaOf(added, most)} />
        <path d={areaOf(stands, most)} />
      </svg>
      <p>
        <span>{t('grow.kept.all')}</span>
        <span>{t('grow.kept.now')}</span>
      </p>
    </div>
  )
}
