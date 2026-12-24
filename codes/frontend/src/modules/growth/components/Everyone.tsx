// Every learner of the module in small, all on one time axis: to see who grew when, and to pick from.
import type { Span } from '@/lib/geometry'
import { useEffect, useId } from 'react'
import { Hint } from '@/components/charts/Hint'
import { Legend } from '@/components/charts/StackBar'
import { Avatar } from '@/components/ui/avatar'
import { Empty } from '@/components/ui/feedback'
import { Filtering } from '@/components/ui/filtering'
import { Icon } from '@/components/ui/icon'
import { RepoLink } from '@/components/ui/repo-link'
import { Rolling } from '@/components/ui/rolling'
import type { Option } from '@/components/ui/option'
import { Select } from '@/components/ui/select'
import { WorkTags } from '@/components/ui/work-tags'
import { askGrown, checkSoon } from '@/lib/api'
import type { Growth, GrowthRow, Learner } from '@/lib/dto'
import { scrollTo } from '@/lib/dom'
import { closed, FILE_HUE, FILE_KINDS, GROWTH_LOOK } from '@/lib/enums'
import type { Field } from '@/lib/filters'
import { nameParts } from '@/lib/results'
import { isPlain, Link } from '@/lib/router'
import { useShuffle } from '@/lib/shuffle'
import { ANY_WORK } from '@/lib/uses'
import { useWords } from '@/lib/words'
import { isGrown } from '@/modules/growth/lib/place'
import { isSign, layersOf, placeIn, SORTS, spanOf, TALL, valueOf, WIDE, type Sort } from '@/modules/growth/lib/small'

interface EveryoneProps {
  learners: readonly Learner[]
  /** what they are narrowed by, beside the order */
  fields: readonly Field[]
  /** how many there are without a filter */
  of: number
  onSet: (changes: Record<string, string | null>) => void
  growth: Growth
  here: string
  sort: string | null
  linkTo: (learner: string) => string
  onSort: (sort: string | null) => void
}
const AGAIN_MS = 3000
const SORT_ICON: Readonly<Record<Sort, string>> = {
  name: 'az',
  lines: 'plusminus',
  commits: 'pulse',
  first: 'flag',
  last: 'clock',
  steps: GROWTH_LOOK.steps[0],
  small: GROWTH_LOOK.small[0],
  days: GROWTH_LOOK.days[0],
  docs: GROWTH_LOOK.docs[0],
  tests: GROWTH_LOOK.tests[0],
  kept: GROWTH_LOOK.kept[0],
}

function Small({ row, span }: { row: GrowthRow; span: Span }) {
  const id = useId()
  const until = row.until ? placeIn(span, Date.parse(row.until) / 1000) : WIDE
  return (
    <svg viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="none" aria-hidden="true">
      {until < WIDE && (
        <mask id={id}>
          <rect width={WIDE} height={TALL} fill="#fff" fillOpacity="0.4" />
          <rect width={Math.max(0, until)} height={TALL} fill="#fff" />
        </mask>
      )}
      <g mask={until < WIDE ? `url(#${id})` : undefined}>
        {layersOf(row, span).map(({ kind, path }) => (
          <path key={kind} d={path} className={FILE_HUE[kind]} />
        ))}
      </g>
    </svg>
  )
}

interface CardProps extends Pick<EveryoneProps, 'linkTo'> {
  learner: Learner
  row: Growth['learners'][string] | undefined
  span: Span
  isHere: boolean
  sort: Sort
}
function Card({ learner, row, span, isHere, sort, linkTo }: CardProps) {
  const { translate, full, num } = useWords()
  const { name } = nameParts(learner.name)
  const shown = isGrown(row) ? row : null
  const state = shown ? 'ready' : row?.state === 'ready' ? 'empty' : (row?.state ?? 'waiting')
  return (
    <li data-row={learner.id}>
      <Link
        href={linkTo(learner.id)}
        className="small-card"
        aria-current={isHere ? 'true' : undefined}
        data-testid={`grow-pick-${learner.id}`}
        onPointerEnter={() => {
          if (shown) void askGrown(learner.id).catch(() => undefined)
        }}
        onClick={event => {
          if (isPlain(event)) scrollTo('page')
        }}
      >
        <span className="small-who">
          <Avatar name={learner.name} repo={learner.repo} size="sm" />
          <b>{name}</b>
          {shown && isSign(sort) && (
            <span className="chip">
              <Icon name={SORT_ICON[sort]} />
              <Rolling text={shown.signs[sort] ? `${num(Math.round(valueOf(shown, sort) * 100))}%` : '–'} />
            </span>
          )}
        </span>
        <span className="small-picture" data-state={state}>
          {shown ? (
            <Small row={shown} span={span} />
          ) : (
            <Icon name={{ waiting: 'sync', failed: 's-missing', empty: 'box', ready: 'box' }[state]} />
          )}
        </span>
        {shown ? (
          <span className="small-says">
            <b>
              <Rolling text={full(valueOf(shown, 'lines'))} />
            </b>{' '}
            {translate('act.lines')}
            <span>
              <Rolling text={translate('act.commits.n', { n: shown.commits })} />
            </span>
          </span>
        ) : (
          <span className="small-says">{translate(`grow.${state}`)}</span>
        )}
        {shown !== null && shown.later > 0 && (
          <span className="small-late">
            <Icon name="f-lock" />
            {translate('lock.later', { n: shown.later })}
          </span>
        )}
        <WorkTags learner={learner} />
      </Link>
      <RepoLink learner={learner} from="grow-pick" bare />
    </li>
  )
}

export function Everyone({ learners, fields, of, growth, here, sort: asked, linkTo, onSet, onSort }: EveryoneProps) {
  const { translate, date } = useWords()
  const sort = closed(SORTS).or(asked, 'name')
  const rows = learners.flatMap(learner => {
    const row = growth.learners[learner.id]
    return isGrown(row) ? [row] : []
  })
  const waits = learners.some(learner => growth.learners[learner.id]?.state === 'waiting')
  useEffect(() => {
    if (!waits) return
    const timer = window.setInterval(checkSoon, AGAIN_MS)
    return () => {
      window.clearInterval(timer)
    }
  }, [waits])
  const span: Span = rows.length ? spanOf(rows) : [0, 1]
  const value = (learner: Learner) => {
    const row = growth.learners[learner.id]
    return isGrown(row) && sort !== 'name' ? valueOf(row, sort) : -Infinity
  }
  const byName = (one: Learner, next: Learner) => one.name.localeCompare(next.name)
  const list = [...learners].sort((one, next) => (sort === 'name' ? 0 : value(next) - value(one)) || byName(one, next))
  const box = useShuffle<HTMLUListElement>(list.map(learner => learner.id).join())
  const [from, to] = span.map(moment => date(new Date(moment * 1000).toISOString().slice(0, 10), 'short'))
  const options = SORTS.map((key): Option => ({
    value: key,
    label: translate(isSign(key) ? `grow.sign.${key}` : `grow.sort.${key}`),
    icon: SORT_ICON[key],
  }))
  return (
    <section className="panel grow-everyone" id="everyone">
      <header>
        <h2 className="titled">
          <span className="well">
            <Icon name="people" />
          </span>
          {translate('grow.everyone')}
          <Hint name="everyone" title={translate('grow.everyone')} />
        </h2>
        {rows.length > 0 && <p>{translate('grow.everyone.text', { a: from ?? '', b: to ?? '' })}</p>}
      </header>
      <Filtering
        from="grow"
        fields={fields}
        narrowed={learners.length < of}
        count={translate('count.of', { a: learners.length, b: of })}
        onSet={(kind, values) => {
          onSet({ [kind]: values.join(',') || null })
        }}
        onClear={() => {
          onSet(ANY_WORK)
        }}
      >
        <Select
          label={translate('sort')}
          icon="sort"
          options={options}
          value={[sort]}
          testid="grow-sort"
          onPick={([next]) => {
            onSort(next && next !== 'name' ? next : null)
          }}
        />
      </Filtering>
      {!list.length && <Empty icon="search" title={translate('empty.filter')} />}
      <ul ref={box}>
        {list.map(learner => (
          <Card
            key={learner.id}
            learner={learner}
            row={growth.learners[learner.id]}
            span={span}
            isHere={learner.id === here}
            sort={sort}
            linkTo={linkTo}
          />
        ))}
      </ul>
      {rows.length > 0 && (
        <Legend parts={FILE_KINDS.values.map(kind => ({ key: kind, label: translate(`act.file.${kind}`), hue: FILE_HUE[kind] }))} />
      )}
    </section>
  )
}
