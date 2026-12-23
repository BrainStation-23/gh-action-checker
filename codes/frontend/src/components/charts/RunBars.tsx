// One bar per run, in the colour of how it came out, over lines that say how long it took. Each opens its run.
import { callout, type Callout } from '@/lib/callout'
import { Icon } from '@/components/ui/icon'
import { measured } from '@/lib/measured'
import { Link } from '@/lib/router'
import { useWidth } from '@/lib/width'

export interface RunBar {
  key: string | number
  href: string
  hue: string
  icon: string
  value: number
  /** the day it ran, for the two ends of the row */
  day: string
  says: string
  card: Callout
}
interface RunBarsProps {
  runs: readonly RunBar[]
  label: string
  /** a length of time as text */
  length: (seconds: number) => string
}
/** The lengths a line may stand for, in seconds. */
const LINES = [10, 30, 60, 300, 900, 1800, 3600, 7200, 21_600]
/** What a finger needs for one bar, with the gap: on a small screen the oldest runs are left out. */
const ROOM = 26
const FEWEST = 6
/** how many lines at most, and how far apart they stand at least, as a part of the height */
const [MOST_LINES, APART] = [3, 0.2]

/* The root keeps one long run from flattening the rest. */
const heightOf = (value: number, most: number) => Math.sqrt(value / most)

/** From the longest down, each far enough from the one above it. */
function linesOf(most: number): number[] {
  const lines: number[] = []
  for (const seconds of LINES.toReversed()) {
    const above = lines.at(-1)
    const isClear = heightOf(seconds, most) >= APART && (above === undefined || heightOf(above, most) - heightOf(seconds, most) >= APART)
    if (seconds <= most && isClear && lines.length < MOST_LINES) lines.push(seconds)
  }
  return lines
}

export function RunBars({ runs: all, label, length }: RunBarsProps) {
  const [watch, width] = useWidth<HTMLUListElement>()
  const runs = width ? all.slice(-Math.max(FEWEST, Math.floor(width / ROOM))) : all
  const most = Math.max(1, ...runs.map(run => run.value))
  return (
    <div className="run-chart">
      <div className="run-lines" aria-hidden="true">
        {linesOf(most).map(seconds => (
          <span key={seconds} className="pc-low" {...measured({ foot: heightOf(seconds, most) * 100 })}>
            {length(seconds)}
          </span>
        ))}
      </div>
      <ul ref={watch} className="run-bars" aria-label={label}>
        {runs.map((run, index) => (
          <li key={run.key}>
            <Link href={run.href} aria-label={run.says} data-testid={`activity-run-${run.key}`} {...callout(run.card)}>
              <i
                data-point
                className={`pc-tall ${run.hue}`}
                {...measured({ tall: Math.max(8, heightOf(run.value, most) * 100), i: index })}
              />
              <span className={run.hue}>
                <Icon name={run.icon} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="run-ends" aria-hidden="true">
        <span>{runs[0]?.day}</span>
        <span>{runs.at(-1)?.day}</span>
      </p>
    </div>
  )
}
