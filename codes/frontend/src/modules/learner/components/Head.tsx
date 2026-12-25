// Who this is and how far the repo has come: the total as a ring, and every mark drawn part by part.
import { Suspense, ViewTransition } from 'react'
import { Avatar } from '@/components/ui/avatar'
import { Band } from '@/components/ui/band'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { LockChip } from '@/components/ui/lock'
import { Rolling } from '@/components/ui/rolling'
import type { Item, Learner, Module } from '@/lib/dto'
import { late } from '@/lib/late'
import { measured } from '@/lib/measured'
import { bandTone, isLost, itemIcon, nameParts, partId, partsOf, passRule, projected, toneOfBand, type Worth } from '@/lib/results'
import { Link, withQuery } from '@/lib/router'
import { partLook } from '@/lib/tech'
import { useWords } from '@/lib/words'
import { Hint, type TabProps } from '@/modules/learner/components/kit'
import { InModules } from '@/modules/learner/components/InModules'
import { Marked } from '@/modules/learner/components/Marked'
import { digestLink } from '@/modules/reports/lib/digest'

/** Only a trainer needs its code. */
const Notes = late(() => import('@/modules/trainer/components/LearnerNotes'))

interface HeadProps {
  module: Module
  learner: Learner
  fixed: ReadonlySet<string>
  item: string
  /** the branch the page shows; empty for the checked one */
  branch: string
  href: TabProps['href']
  onClear: () => void
}

/** With more parts than this a part is too thin to point at: what was won and what was lost are one piece each. */
const MOST = 9
interface Piece {
  key: string
  look: 'won' | 'tried' | 'lost'
  size: number
  tip: string
}
function usePieces(item: Item, parts: readonly Worth[], fixed: ReadonlySet<string>): Piece[] {
  const { translate, num } = useWords()
  const lookOf = (part: Worth) => (isLost(part) ? (fixed.has(partId(item, part)) ? 'tried' : 'lost') : 'won')
  const counted = parts.filter(part => part.worth > 0)
  const inOrder = (['won', 'tried', 'lost'] as const).map(look => ({ look, list: counted.filter(part => lookOf(part) === look) }))
  if (counted.length > MOST)
    return inOrder
      .filter(({ list }) => list.length)
      .map(({ look, list }) => ({
        key: look,
        look,
        size: list.length,
        tip: `${translate(`piece.${look}`)}: ${translate('of', { a: list.length, b: counted.length })}`,
      }))
  return inOrder.flatMap(({ look, list }) =>
    list.map(part => ({ key: part.name, look, size: 1, tip: `${part.name}: ${look === 'won' ? '+' : '−'}${num(part.worth)}` })),
  )
}

function StripItem({
  module,
  learner,
  item,
  fixed,
  here,
  href,
}: Omit<HeadProps, 'item' | 'branch' | 'onClear'> & { item: Item; here: boolean }) {
  const { translate, num, site } = useWords()
  const { mark, parts } = partsOf(module, learner, item)
  const pieces = usePieces(item, parts, fixed)
  return (
    <Link
      href={href({ tab: 'marks', item: item.key })}
      className="grows"
      {...measured({ grow: mark.marks })}
      aria-current={here ? 'true' : undefined}
      aria-label={`${item.title}: ${translate('of', { a: mark.earned, b: mark.marks })}`}
      data-testid={`learner-strip-${item.key}`}
    >
      <span className="cells">
        {pieces.map(piece => (
          <i key={piece.key} className={`${piece.look} grows`} {...measured({ grow: piece.size })} data-tip={piece.tip} />
        ))}
      </span>
      <span className="tag">
        <Icon name={itemIcon(site, item.key)} />
        <b>{item.title}</b>
        <small>
          {num(mark.earned)}/{num(mark.marks)}
        </small>
      </span>
    </Link>
  )
}

export function Head({ module, learner, fixed, item, branch, href, onClear }: HeadProps) {
  const words = useWords()
  const { translate, num, site } = words
  const { name, code } = nameParts(learner.name)
  const next = projected(module, learner, fixed)
  const tone = learner.band ? bandTone(module, learner.band) : 'none'
  return (
    <header className={`learner-head lit-${tone}`}>
      <ViewTransition name={`face-${learner.id}`} share="face" default="none">
        <Avatar name={learner.name} repo={learner.repo} size="xl" />
      </ViewTransition>
      <div className="says">
        <h1>{name}</h1>
        {code && <p>{code}</p>}
        <Marked learner={learner} href={href} />
        <p className="seals">
          <span className={`chip ${learner.passed ? 'pass' : 'fail'}`}>
            <Icon name={learner.passed ? 's-pass' : 's-fail'} />
            {translate(learner.passed ? 'passed' : 'notyet')}
          </span>
          {learner.band && <Band tone={toneOfBand(module, learner.band)}>{learner.band}</Band>}
          <LockChip lock={learner.lock} />
          {learner.stacks.map(part => (
            <Link key={`${part.stack}/${part.path}`} href={href({ tab: 'code', path: part.path, ref: '' })} data-tip={part.path}>
              <Icon name={partLook(site, learner, part).icon} />
              {partLook(site, learner, part).name}
            </Link>
          ))}
          {site.activity && (
            <Link href={withQuery('/growth', new URLSearchParams(), { learner: learner.id, branch })} data-testid="learner-growth">
              <Icon name="trend" />
              {translate('nav.trend')}
            </Link>
          )}
          <Link href={digestLink('student', learner.id)} data-testid="learner-digest">
            <Icon name="report" />
            {translate('dig.student')}
          </Link>
        </p>
        <div className="learner-more">
          <InModules learner={learner} />
          {site.trainer !== 'off' && (
            <Suspense>
              <Notes.Part learner={learner.id} />
            </Suspense>
          )}
        </div>
      </div>
      <div className={`total ${tone}`} {...measured({ v: next.percent / 100 })}>
        <p className="ring-face" aria-live="polite">
          <i className="ring-arc" aria-hidden="true" />
          <i className="ring-end" aria-hidden="true" />
          <b>
            <Rolling text={num(next.percent)} counts />
            <small>%</small>
          </b>
        </p>
        <span>
          <Hint title={translate('marks')} note={`${translate('hint.total')} ${passRule(module.scoring, words)}`}>
            {translate(fixed.size ? 'try.real' : 'marks.of', { a: learner.earned, b: learner.total })}
          </Hint>
        </span>
      </div>
      <nav className="mark-strip slides" aria-label={translate('items')}>
        {module.scoring.items.map(one => (
          <StripItem key={one.key} module={module} learner={learner} item={one} fixed={fixed} here={one.key === item} href={href} />
        ))}
      </nav>
      {fixed.size > 0 && (
        <p className="try-line">
          <Icon name="spark" />
          <span>
            <Rolling text={translate('try.line', { n: fixed.size, from: learner.percent, to: next.percent })} />{' '}
            {translate(next.passes ? 'try.passes' : 'try.open')}
          </span>
          <Button look="quiet" icon="undo" data-testid="learner-try-clear" onClick={onClear}>
            {translate('clear')}
          </Button>
        </p>
      )}
    </header>
  )
}
