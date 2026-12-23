// One item explained part by part: what each part is worth, what was found, and what the total would be with it fixed.
import { useState, type ReactNode } from 'react'
import { callout } from '@/lib/callout'
import { measured } from '@/lib/measured'
import { average, categoryOf, isLost, itemIcon, keyOf, markOf, partId, partsOf, statusWord, toneOf, type Worth } from '@/lib/results'
import { Link } from '@/lib/router'
import type { Item, Learner, Module } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Button } from '@/components/ui/button'
import { Icon, PartIcon, StatusIcon } from '@/components/ui/icon'
import { Reasons } from '@/components/ui/reasons'
import { Segments } from '@/components/ui/segments'
import { Gloss } from '@/components/ui/tip'
import { ItemCause, PartCause } from '@/modules/learner/components/Cause'
import { Everyone } from '@/modules/learner/components/Everyone'
import { ItemList } from '@/modules/learner/components/ItemList'
import { FoundRules } from '@/modules/learner/components/FoundRules'
import { Hint } from '@/modules/learner/components/kit'

const PATHS =
  /`[^`]+`|(?:[\w.@-]+\/)+[\w.@-]*[\w@-]|\b[\w-]+\.(?:md|ya?ml|json|toml|lock|cs|ts|tsx|js|jsx|py|java|kt|go|php|css|scss|html|sql|sh|xml|csproj|sln)\b/g
interface Tools {
  fixed: ReadonlySet<string>
  onTry: (id: string) => void
  codeLink: (path: string, line?: string) => string
}
/** With more parts than this only the lost ones are shown at first; fewer are all there, the lost ones first. */
const FEW = 6

/* A file named as evidence opens in the Code tab; a file reported missing stays plain text. */
function withFiles(text: string, codeLink: Tools['codeLink']): ReactNode {
  const out: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(PATHS)) {
    const [name] = match
    if (name.startsWith('home/') || text[match.index - 1] === '/') continue
    out.push(
      <Gloss key={`t${last}`}>{text.slice(last, match.index)}</Gloss>,
      name.startsWith('`') ? (
        <code key={match.index}>{name.slice(1, -1)}</code>
      ) : (
        <Link key={match.index} href={codeLink(name)}>
          {name}
        </Link>
      ),
    )
    last = match.index + name.length
  }
  return (
    <>
      {out}
      <Gloss>{text.slice(last)}</Gloss>
    </>
  )
}
const twoPlaces = (value: number) => String(Number(value.toFixed(2)))

function Point({ item, part, tools, module }: { item: Item; part: Worth; tools: Tools; module: Module }) {
  const { translate, has, num, digits } = useWords()
  const named = `cause.name.${keyOf(part)}`
  const id = partId(item, part)
  const lost = isLost(part)
  /* With the counts read, the detail and the command only repeat the numbers below. */
  const counted = typeof part.passed === 'number'
  const numbers = [
    ['test.passed', part.passed],
    ['test.failed', part.failed],
    ['test.skipped', part.skipped],
  ] as const
  return (
    <li>
      <StatusIcon status={part.status} />
      <div>
        <b className="part-name">
          <PartIcon part={part} />
          {has(named) ? translate(named) : part.name}
          {lost && <small>{statusWord(module, part.status)}</small>}
        </b>
        <PartCause item={item} part={part} log={module.run}>
          {!counted && (
            <Reasons detail={part.detail} draw={text => (part.absent ? <Gloss>{text}</Gloss> : withFiles(text, tools.codeLink))} />
          )}
          {part.rules && <FoundRules rules={part.rules} codeLink={tools.codeLink} />}
        </PartCause>
        {counted && (
          <p className="nums">
            {numbers.map(
              ([key, value]) =>
                typeof value === 'number' && (
                  <span key={key}>
                    <b>{num(value)}</b> {translate(key)}
                  </span>
                ),
            )}
            {typeof part.coverage === 'number' && (
              <span>
                <b>{num(part.coverage)}%</b> {translate('coverage')}
              </span>
            )}
            {part.seconds ? <span>{translate('seconds', { n: part.seconds })}</span> : null}
          </p>
        )}
        {counted && part.command && <code className="command">{part.command}</code>}
        {part.path && (
          <Link className="open-code" href={tools.codeLink(part.path === '.' ? '' : part.path)}>
            <Icon name="dir" />
            {part.path}
          </Link>
        )}
      </div>
      <div className="worth">
        <strong className={part.status}>
          {part.worth ? `${lost ? '−' : '+'}${digits(twoPlaces(part.worth))}` : statusWord(module, part.status)}
        </strong>
        {lost && (
          <Button
            aria-pressed={tools.fixed.has(id)}
            icon={tools.fixed.has(id) ? 's-pass' : 'undo'}
            data-testid="learner-try-fix"
            onClick={() => {
              tools.onTry(id)
            }}
          >
            {translate('try')}
          </Button>
        )}
      </div>
    </li>
  )
}

type Show = 'lost' | 'won' | 'all'
function ItemPanel({ module, learner, item, tools }: { module: Module; learner: Learner; item: Item; tools: Tools }) {
  const { translate, num, digits, site } = useWords()
  const [show, setShow] = useState<Show | null>(null)
  const { mark, even, passed, parts, seen } = partsOf(module, learner, item)
  const showing = show ?? (parts.length > FEW ? 'lost' : 'all')
  const kind = categoryOf(module, item.category)
  const lost = parts.filter(isLost)
  const won = parts.filter(part => !isLost(part))
  const views = { lost, won, all: [...lost, ...won] }
  const mean = average(module.learners, one => markOf(module, one, item.key).earned)
  const shareOf = (marks: number) => (mark.marks ? marks / mark.marks : 0)
  const count = parts.filter(part => part.worth > 0).length
  const each = digits(twoPlaces(mark.marks / Math.max(1, count)))
  const says = !even
    ? translate(mark.status === 'pass' ? 'item.whole.pass' : 'item.whole', { status: statusWord(module, mark.status) })
    : count === 1
      ? translate('item.single', { n: mark.marks })
      : translate('item.parts', { a: passed, b: count, each, earned: mark.earned })
  const point = (part: Worth, index: number) => <Point key={`${part.name}${index}`} item={item} part={part} tools={tools} module={module} />
  return (
    <section className={`item ${toneOf(kind.tone)}`} aria-label={item.title}>
      <header>
        <span className="item-sign" aria-hidden="true">
          <Icon name={itemIcon(site, item.key)} />
        </span>
        <div>
          <h2>{item.title}</h2>
          <p>
            {kind.title} · {kind.note}
          </p>
        </div>
        <p className="of">
          <Hint title={item.title} note={translate('hint.mark')}>
            <b>{num(mark.earned)}</b>/ {num(mark.marks)}
          </Hint>
        </p>
      </header>
      <div
        className="scale"
        aria-hidden="true"
        {...callout({ title: translate('of', { a: mark.earned, b: mark.marks }), note: translate('hint.scale') })}
      >
        <i className={mark.status} {...measured({ v: shareOf(mark.earned) })} />
        <u {...measured({ at: shareOf(mean) })} />
      </div>
      <ItemCause item={item} parts={parts} found={says} />
      <p className="note">{translate('item.average', { mean, b: mark.marks })}</p>
      {lost.length > 0 && won.length > 0 && (
        <Segments<Show>
          label={translate('item.show')}
          testid={`learner-parts-${item.key}`}
          value={showing}
          onPick={setShow}
          options={[
            { value: 'lost', label: `${translate('lost')} ${digits(lost.length)}`, icon: 's-fail' },
            { value: 'won', label: `${translate('earned')} ${digits(won.length)}`, icon: 's-pass' },
            { value: 'all', label: translate('show.all'), icon: 'all' },
          ]}
        />
      )}
      <ol className="points">{(views[showing].length ? views[showing] : views.all).map(point)}</ol>
      {seen.length > 0 && (
        <details open={lost.length > 0}>
          <summary>
            <Icon name="eye" />
            {translate('item.seen', { n: seen.length })}
          </summary>
          <ul className="points">{seen.map(point)}</ul>
        </details>
      )}
    </section>
  )
}

interface MarksProps extends Tools {
  module: Module
  learner: Learner
  item: string
  all: boolean
  itemLink: (key: string) => string
  /** the same item of another learner */
  personLink: (learner: string) => string
}
export function Marks({ module, learner, item, all, itemLink, personLink, ...tools }: MarksProps) {
  const shown = module.scoring.items.filter(one => all || one.key === item)
  const [only] = shown
  return (
    <div className="marks-grid">
      <ItemList module={module} learner={learner} here={all ? '' : item} itemLink={itemLink} />
      <div className="items">
        {shown.map(one => (
          <ItemPanel key={one.key} module={module} learner={learner} item={one} tools={tools} />
        ))}
        {only && shown.length === 1 && <Everyone module={module} learner={learner} item={only} linkTo={personLink} />}
      </div>
    </div>
  )
}
