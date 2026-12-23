// Every module's average, and of all of them together: the ones beside the module on screen.
import { Meter } from '@/components/ui/feedback'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { Segments } from '@/components/ui/segments'
import type { Module, Waiting } from '@/lib/dto'
import { MISSING, type Missing } from '@/lib/enums.generated'
import { byWeek, EVERY, isJoined } from '@/lib/joined'
import { average, markOf, meanOf, weighed } from '@/lib/results'
import { moduleIcon } from '@/lib/signs'
import { useWords } from '@/lib/words'

interface AveragesProps {
  module: Module
  modules: readonly Module[]
  all: Module | undefined
  waiting: readonly Waiting[]
  missing: Missing
  onMissing: (missing: Missing) => void
  onPick: (key: string) => void
}
interface Line {
  key: string
  title: string
  tip: string
  mean: number
  opens: boolean
}

function Row({ line, onPick }: { line: Line; onPick: AveragesProps['onPick'] }) {
  const { num } = useWords()
  const inside = (
    <>
      <Icon name={moduleIcon(line.key)} />
      <b>{line.title}</b>
      <Meter share={line.mean / 100} />
      <em>
        <Rolling text={num(line.mean)} counts />
        <small>%</small>
      </em>
    </>
  )
  const about = { 'data-tip': line.tip, 'data-testid': `average-${line.key}` }
  return (
    <li className={line.key === EVERY ? 'every' : undefined}>
      {line.opens ? (
        <button
          type="button"
          {...about}
          onClick={() => {
            onPick(line.key)
          }}
        >
          {inside}
        </button>
      ) : (
        <p {...about}>{inside}</p>
      )}
    </li>
  )
}

/** With every module on screen the switch below decides whether a module's empty places count as 0, in its own line too. */
function meanIn(module: Module, { key, learners }: Module, missing: Missing): { mean: number; people: number } {
  if (!isJoined(module) || missing === 'out') return { mean: meanOf(learners), people: learners.length }
  const marks = weighed(module.learners.map(learner => markOf(module, learner, key)))
  return { mean: average(marks, mark => mark.share) * 100, people: marks.length }
}

export function Averages({ module, modules, all, waiting, missing, onMissing, onPick }: AveragesProps) {
  const { translate } = useWords()
  const others = [...modules].filter(one => one.key !== module.key && one.learners.length).sort(byWeek)
  if (!others.length && !waiting.length) return null
  const lineOf = (one: Module): Line => {
    const { mean, people } = meanIn(module, one, missing)
    return { key: one.key, title: one.title, tip: translate('average.of', { n: people }), mean, opens: true }
  }
  const together = all ?? { ...module, key: EVERY, title: translate('modules.all') }
  const handedIn = others.reduce((sum, one) => sum + one.learners.length, 0)
  const isPartly = isJoined(module) && handedIn < module.learners.length * module.scoring.items.length
  return (
    <>
      <ul className="averages" aria-label={translate('average.modules')}>
        {others.map(one => (
          <Row key={one.key} line={lineOf(one)} onPick={onPick} />
        ))}
        {waiting.map(one => (
          <li key={one.key} className="waits">
            <p data-tip={translate('module.waits', { n: one.people })} data-testid={`average-${one.key}`}>
              <Icon name={moduleIcon(one.key)} />
              <b>{one.title}</b>
              <Icon name="clock" />
              <small>{translate('module.waits.n', { n: one.people })}</small>
            </p>
          </li>
        ))}
        {!isJoined(module) && <Row line={{ ...lineOf(together), opens: Boolean(all) }} onPick={onPick} />}
      </ul>
      {isPartly && (
        <div className="averages-missing">
          <span>{translate('missing')}</span>
          <Segments
            label={translate('missing')}
            testid="average-missing"
            value={missing}
            onPick={onMissing}
            options={MISSING.map(value => ({ value, label: translate(`missing.${value}`), icon: value === 'out' ? 's-na' : 's-fail' }))}
          />
        </div>
      )}
    </>
  )
}
