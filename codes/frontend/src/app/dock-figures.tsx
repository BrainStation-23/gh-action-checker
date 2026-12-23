// What is going on in the checker, as the floating bar tells it, and the list a reader picks these facts from. A fact the
// server does not have is said to be unknown, never shown as a nought.
import { useCallback, useState } from 'react'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { useMinute } from '@/lib/clock'
import { nextOf } from '@/lib/cron'
import { useDismiss } from '@/lib/dom'
import { flipFigure, useFigures } from '@/lib/dock'
import { DOCK_FIGURE, type DockFigure } from '@/lib/enums.generated'
import { standOver } from '@/lib/over'
import { Link } from '@/lib/router'
import { useWayTo } from '@/lib/scope'
import { CHECKER, useNewestRuns } from '@/lib/runs'
import { useWords, type Words } from '@/lib/words'

const ICON: Readonly<Record<DockFigure, string>> = { checked: 'timer', next: 'alarm', running: 'play', learners: 'people' }

interface Fact {
  text: string
  tip: string
  href: string
  /** it is happening now */
  live?: boolean
}
interface Known {
  words: Words
  now: number
  /** the checker's runs that have not ended; undefined while nobody knows */
  running: readonly string[] | undefined
}

const FACT: Readonly<Record<DockFigure, (known: Known) => Fact>> = {
  checked: ({ words: { translate, ago, when, site } }) => ({
    text: site.updated ? ago(site.updated) : translate('dock.unknown'),
    tip: site.updated ? translate('dock.checked.tip', { when: when(site.updated) }) : translate('dock.unknown'),
    href: '/results',
  }),
  next({ words: { translate, ago, when, site }, now }) {
    const next = nextOf(site.schedule, now)
    const stamp = next === null ? '' : new Date(next).toISOString()
    return {
      text: stamp ? ago(stamp) : translate('dock.unknown'),
      tip: stamp ? translate('dock.next.tip', { when: when(stamp) }) : translate('dock.next.none'),
      href: '/how',
    }
  },
  running: ({ words: { translate, digits }, running }) => ({
    text: running ? (running.length ? digits(running.length) : translate('dock.none')) : translate('dock.unknown'),
    tip: translate('dock.running.tip'),
    href: running?.[0] ? `/runs/${CHECKER}/${running[0]}` : '/runs',
    live: Boolean(running?.length),
  }),
  learners: ({ words: { translate, digits, site } }) => ({
    text: digits(site.learners),
    tip: translate('dock.learners.tip'),
    href: '/results',
  }),
}

/** `named`: in the pane, where each has a row of its own. */
export function Figures({ named = false }: { named?: boolean }) {
  const words = useWords()
  const chosen = useFigures()
  const now = useMinute()
  const { data } = useNewestRuns(words.site.news ? CHECKER : '')
  const wayTo = useWayTo()
  const running = data?.runs?.filter(run => run.result === 'running').map(run => String(run.id))
  return (
    <ul className={named ? 'dock-facts named' : 'dock-facts'}>
      {chosen.map(figure => {
        const { text, tip, href, live } = FACT[figure]({ words, now, running })
        const name = words.translate(`dock.${figure}`)
        return (
          <li key={figure}>
            <Link href={wayTo(href)} data-tip={`${name}: ${tip}`} data-live={live || undefined} data-testid={`dock-${figure}`}>
              <Icon name={ICON[figure]} />
              <small>{name}</small>
              <b>
                <Rolling text={text} />
              </b>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function Choose({ from }: { from: string }) {
  const { translate } = useWords()
  const chosen = useFigures()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => {
    setOpen(false)
  }, [])
  const box = useDismiss<HTMLDivElement>(open, close)
  return (
    <div className="dock-choose" ref={box}>
      <button
        type="button"
        className="btn quiet square"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={translate('dock.choose')}
        data-tip={open ? undefined : translate('dock.choose')}
        data-testid={`${from}-choose`}
        onClick={() => {
          setOpen(!open)
        }}
      >
        <Icon name="sliders" />
      </button>
      {open && (
        <div ref={standOver} className="menu-box" role="dialog" aria-label={translate('dock.choose')}>
          <p>{translate('dock.choose')}</p>
          {DOCK_FIGURE.map(figure => (
            <label key={figure}>
              <input
                type="checkbox"
                checked={chosen.includes(figure)}
                disabled={chosen.length === 1 && chosen[0] === figure}
                data-testid={`${from}-choose-${figure}`}
                onChange={() => {
                  flipFigure(figure)
                }}
              />
              <Icon name={ICON[figure]} />
              <span>{translate(`dock.${figure}`)}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  )
}
