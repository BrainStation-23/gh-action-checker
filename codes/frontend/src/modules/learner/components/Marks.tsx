// One item explained part by part: what each part is worth, what was found, and what the total would be with it fixed.
import { useState, type ReactNode } from 'react'
import { average, categoryOf, isLost, itemIcon, markOf, partId, partsOf, statusWord, toneOf, type Worth } from '@/lib/results'
import { Link } from '@/lib/router'
import type { Item, Learner, Module } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Button } from '@/components/ui/button'
import { Icon, StatusIcon } from '@/components/ui/icon'
import { Reasons } from '@/components/ui/reasons'
import { Segments } from '@/components/ui/segments'
import { Gloss } from '@/components/ui/tip'

const PATHS =
  /`[^`]+`|(?:[\w.@-]+\/)+[\w.@-]*[\w@-]|\b[\w-]+\.(?:md|ya?ml|json|toml|lock|cs|ts|tsx|js|jsx|py|java|kt|go|php|css|scss|html|sql|sh|xml|csproj|sln)\b/g
const ABSENT = /missing|does not cover|not found|no heading/i
interface Tools {
  fixed: ReadonlySet<string>
  onTry: (id: string) => void
  codeLink: (path: string) => string
}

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

function Point({ item, part, tools, scoring }: { item: Item; part: Worth; tools: Tools; scoring: Module['scoring'] }) {
  const { t, num, digits } = useWords()
  const id = partId(item, part)
  const lost = isLost(part)
  /* With the counts read, the detail and the command only repeat the numbers below. */
  const counted = typeof part.passed === 'number'
  const absent = ABSENT.test(part.detail ?? '')
  const numbers = [
    ['test.passed', part.passed],
    ['test.failed', part.failed],
    ['test.skipped', part.skipped],
  ] as const
  return (
    <li>
      <StatusIcon status={part.status} />
      <div>
        <b>{part.name}</b>
        {!counted && <Reasons detail={part.detail} draw={text => (absent ? <Gloss>{text}</Gloss> : withFiles(text, tools.codeLink))} />}
        {counted && (
          <p className="nums">
            {numbers.map(
              ([key, value]) =>
                typeof value === 'number' && (
                  <span key={key}>
                    <b>{num(value)}</b> {t(key)}
                  </span>
                ),
            )}
            {typeof part.coverage === 'number' && (
              <span>
                <b>{num(part.coverage)}%</b> {t('coverage')}
              </span>
            )}
            {part.seconds ? <span>{t('seconds', { n: part.seconds })}</span> : null}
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
          {lost ? `−${digits(twoPlaces(part.worth))}` : part.worth ? `+${digits(twoPlaces(part.worth))}` : statusWord({ scoring }, 'na')}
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
            {t('try')}
          </Button>
        )}
      </div>
    </li>
  )
}

type Show = 'lost' | 'won' | 'all'
function ItemPanel({ module, learner, item, tools }: { module: Module; learner: Learner; item: Item; tools: Tools }) {
  const { t, num, digits } = useWords()
  const [show, setShow] = useState<Show>('lost')
  const { mark, even, passed, parts, seen } = partsOf(module, learner, item)
  const kind = categoryOf(module, item.category)
  const lost = parts.filter(isLost)
  const won = parts.filter(part => !isLost(part))
  const views = { lost, won, all: [...lost, ...won] }
  const mean = average(module.learners, one => markOf(module, one, item.key).earned)
  const count = parts.filter(part => part.worth > 0).length
  const each = digits(twoPlaces(mark.marks / Math.max(1, count)))
  const says = !even
    ? t(mark.status === 'pass' ? 'item.whole.pass' : 'item.whole', { status: statusWord(module, mark.status) })
    : count === 1
      ? t('item.single', { n: mark.marks })
      : t('item.parts', { a: passed, b: count, each, earned: mark.earned })
  const point = (part: Worth, at: number) => (
    <Point key={`${part.name}${at}`} item={item} part={part} tools={tools} scoring={module.scoring} />
  )
  return (
    <section className={`item ${toneOf(kind.tone)}`} aria-label={item.title}>
      <header>
        <div>
          <h2>{item.title}</h2>
          <p>
            {kind.title}. {kind.note}
          </p>
        </div>
        <p className="of">
          <b>{num(mark.earned)}</b>/ {num(mark.marks)}
        </p>
      </header>
      <div className="scale" aria-hidden="true">
        <i className={mark.status} style={{ '--v': mark.marks ? mark.earned / mark.marks : 0 }} />
        <u style={{ left: `${mark.marks ? (mean / mark.marks) * 100 : 0}%` }} />
      </div>
      <p className="says">{says}</p>
      <p className="note">{t('item.average', { mean, b: mark.marks })}</p>
      {lost.length > 0 && won.length > 0 && (
        <Segments<Show>
          label={t('item.show')}
          testid={`learner-parts-${item.key}`}
          value={show}
          onPick={setShow}
          options={[
            { value: 'lost', label: `${t('lost')} ${digits(lost.length)}` },
            { value: 'won', label: `${t('earned')} ${digits(won.length)}` },
            { value: 'all', label: t('show.all') },
          ]}
        />
      )}
      <ol className="points">{(views[show].length ? views[show] : views.all).map(point)}</ol>
      {seen.length > 0 && (
        <details>
          <summary>{t('item.seen', { n: seen.length })}</summary>
          <ul className="points">{seen.map(point)}</ul>
        </details>
      )}
    </section>
  )
}

export function Marks({
  module,
  learner,
  item,
  all,
  itemLink,
  ...tools
}: { module: Module; learner: Learner; item: string; all: boolean; itemLink: (key: string) => string } & Tools) {
  const { t, num, site } = useWords()
  const { items, categories } = module.scoring
  return (
    <div className="marks-grid">
      <nav aria-label={t('items')}>
        {Object.entries(categories).map(([key, kind]) => {
          const mine = items.filter(one => one.category === key)
          return (
            mine.length > 0 && (
              <div key={key}>
                <h3 className={toneOf(kind.tone)}>{kind.title}</h3>
                {mine.map(one => {
                  const mark = markOf(module, learner, one.key)
                  return (
                    <Link
                      key={one.key}
                      href={itemLink(one.key)}
                      aria-current={!all && one.key === item ? 'true' : undefined}
                      data-testid={`learner-item-${one.key}`}
                    >
                      <Icon name={itemIcon(site, one.key)} />
                      <span>{one.title}</span>
                      <em className={mark.status}>
                        {num(mark.earned)}
                        <small>/{num(mark.marks)}</small>
                      </em>
                    </Link>
                  )
                })}
              </div>
            )
          )
        })}
      </nav>
      <div className="items">
        {items
          .filter(one => all || one.key === item)
          .map(one => (
            <ItemPanel key={one.key} module={module} learner={learner} item={one} tools={tools} />
          ))}
      </div>
    </div>
  )
}
