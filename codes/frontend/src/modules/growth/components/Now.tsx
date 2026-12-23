// What the repo is at the commit the film stands on: how many lines of what, the commit itself, and what is there by now.
import { useSyncExternalStore } from 'react'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { callout } from '@/lib/callout'
import type { Grown, GrowthStep } from '@/lib/dto'
import { COMMIT_HUE, COMMIT_ICON, FILE_HUE, FILE_ICON, MILESTONE_LOOK } from '@/lib/enums'
import { FILE_KIND, MILESTONE, type FileKind } from '@/lib/enums.generated'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import type { Film } from '@/modules/growth/lib/film'
import { linesIn, STACK } from '@/modules/growth/lib/scene'

const PARTS = [...STACK].reverse()

interface NumbersProps {
  step: GrowthStep
  hidden: ReadonlySet<FileKind>
  onHide: (kind: FileKind) => void
}
/** The lines by kind; a press takes a kind out of the picture or brings it back. */
export function Numbers({ step, hidden, onHide }: NumbersProps) {
  const { t, full } = useWords()
  const total = linesIn(step.sizes, hidden)
  return (
    <div className="now-lines">
      <p>
        <b className="figure" data-testid="grow-lines">
          <Rolling text={full(total)} />
        </b>
        <small>{t('act.lines')}</small>
      </p>
      <ul>
        {PARTS.map(kind => {
          const lines = step.sizes[FILE_KIND.indexOf(kind)] ?? 0
          return (
            <li key={kind}>
              <button
                type="button"
                aria-pressed={!hidden.has(kind)}
                data-testid={`grow-kind-${kind}`}
                style={{ '--b': FILE_HUE[kind], '--v': total && !hidden.has(kind) ? lines / total : 0 }}
                onClick={() => {
                  onHide(kind)
                }}
              >
                <Icon name={FILE_ICON[kind]} />
                <span>{t(`act.file.${kind}`)}</span>
                <b>{full(lines)}</b>
                <i className="now-share" aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

interface CommitProps {
  grown: Grown
  step: GrowthStep
  href: string
}
export function CommitCard({ grown, step, href }: CommitProps) {
  const { t, full, clock } = useWords()
  const who = grown.people[step.who] ?? ''
  const most = Math.max(1, ...step.top.map(([, added, removed]) => added + removed))
  return (
    <article className="now-commit" style={{ '--b': COMMIT_HUE[step.kind] }} data-testid="grow-commit">
      <header>
        <span className="hue" data-tip={t(`act.kind.${step.kind}`)}>
          <Icon name={COMMIT_ICON[step.kind]} />
        </span>
        <h2>
          <Link href={href}>{step.title || step.sha}</Link>
        </h2>
        <p className="now-updown" aria-label={t('act.updown', { up: full(step.added), down: full(step.removed) })}>
          <b>+{full(step.added)}</b>
          <b>−{full(step.removed)}</b>
        </p>
      </header>
      <ul className="now-facts">
        <li>
          <Avatar name={who} repo="" size="sm" />
          <span>{who}</span>
        </li>
        <li>
          <Icon name="clock" />
          {clock(step.at)}
        </li>
        <li>
          <Icon name={COMMIT_ICON[step.kind]} />
          {t(`act.kind.${step.kind}`)}
        </li>
        <li>
          <Icon name="plusminus" />
          {t(`act.size.${step.size}`)}
        </li>
        <li>
          <Icon name="files" />
          {t('act.files.n', { n: step.files })}
        </li>
        <li className="now-ai" data-on={step.signed || undefined}>
          <Icon name="spark" />
          {t(step.signed ? 'act.signed' : 'grow.noai')}
        </li>
      </ul>
      <ul className="now-files">
        {step.top.map(([path, added, removed]) => (
          <li key={path} style={{ '--v': (added + removed) / most, '--up': added / Math.max(1, added + removed) }}>
            <i aria-hidden="true" />
            <span {...callout({ title: path, value: t('act.updown', { up: full(added), down: full(removed) }), icon: 'file' })}>
              <bdi>{path}</bdi>
            </span>
            <small>{full(added + removed)}</small>
          </li>
        ))}
      </ul>
    </article>
  )
}

/** What a repo can have for the first time: lit once it is there. */
export function Firsts({ grown, film }: { grown: Grown; film: Film }) {
  const { t, date, clock } = useWords()
  const at = useSyncExternalStore(film.watch, film.step)
  return (
    <ul className="now-firsts" aria-label={t('grow.firsts')}>
      {MILESTONE.map(key => {
        const [icon, hue] = MILESTONE_LOOK[key]
        const came = grown.steps.findIndex(step => step.firsts.includes(key))
        const step = grown.steps[came]
        const name = t(`grow.first.${key}`)
        return (
          <li key={key}>
            <button
              type="button"
              disabled={!step}
              data-on={(step && came <= at) || undefined}
              data-testid={`grow-first-${key}`}
              style={{ '--b': hue }}
              onClick={() => {
                film.to(came)
              }}
              {...callout({ title: name, value: step ? clock(step.at) : t('grow.first.none'), note: step?.title ?? '', icon, hue })}
            >
              <span className="hue">
                <Icon name={icon} />
              </span>
              <span>{name}</span>
              <small>{step ? date(step.at.slice(0, 10), 'short') : '–'}</small>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
