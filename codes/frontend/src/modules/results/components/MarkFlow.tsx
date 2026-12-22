// Where every mark went: learners on the left, the scored items in the middle, earned and lost on the right. Pointing
// at a learner, an item or an outcome quiets the rest, and the figures under it follow.
import { memo, useMemo, useState } from 'react'
import { bandsOf, itemIcon, lostOf, markOf, nameParts, surname } from '@/lib/results'
import type { Learner, Module } from '@/lib/dto'
import { useWidth } from '@/lib/width'
import { useWords } from '@/lib/words'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { calm } from '@/lib/dom'
import { Icon } from '@/components/ui/icon'
import { Dots, type Lane } from '@/modules/results/components/Dots'

const MOST_FACES = 12
const GAP = 8
const ITEM_GAP = 14
const BAR = 4
const OUTCOMES = ['earned', 'lost'] as const
type Outcome = (typeof OUTCOMES)[number]
interface Source {
  key: string
  title: string
  short: string
  learners: Learner[]
}
interface Block {
  top: number
  size: number
  scale: number
  used: number
}
interface Ribbon {
  source: string
  item: string
  outcome: Outcome
  value: number
  early: string
  late: string
  lane: Omit<Lane, 'lit'>
}
interface Focus {
  kind: 'source' | 'item' | 'outcome'
  key: string
  title: string
}

/* One source per learner; a large group is gathered into its bands so the picture stays readable. */
function sourcesOf(module: Module): Source[] {
  const { learners } = module
  if (learners.length <= MOST_FACES)
    return learners.map(learner => ({
      key: learner.id,
      title: nameParts(learner.name).name,
      short: surname(learner.name),
      learners: [learner],
    }))
  return bandsOf(module)
    .map(band => ({
      key: band.title,
      title: band.title,
      short: band.title,
      learners: learners.filter(learner => learner.band === band.title),
    }))
    .filter(source => source.learners.length)
}
const sum = (values: number[]) => values.reduce((all, value) => all + value, 0)

function column(sizes: number[], height: number, gap = GAP): Block[] {
  const scale = (height - gap * (sizes.length - 1)) / (sum(sizes) || 1)
  let top = 0
  return sizes.map(size => {
    const block = { top, size: size * scale, scale, used: 0 }
    top += block.size + gap
    return block
  })
}
function take(block: Block | undefined, value: number): [number, number] {
  if (!block) return [0, 0]
  const top = block.top + block.used
  block.used += value * block.scale
  return [top, value * block.scale]
}
const round = (value: number) => value.toFixed(1)
function band(from: number, to: number, [top, tall]: [number, number], [end, thick]: [number, number]): string {
  const middle = round((from + to) / 2)
  return `M${from} ${round(top)}C${middle} ${round(top)} ${middle} ${round(end)} ${to} ${round(end)}V${round(end + thick)}C${middle} ${round(end + thick)} ${middle} ${round(top + tall)} ${from} ${round(top + tall)}Z`
}

function plan(module: Module, width: number) {
  const sources = sourcesOf(module)
  const { items } = module.scoring
  const small = width < 620
  const height = Math.max(small ? 440 : 400, sources.length * (small ? 46 : 44), items.length * 43)
  const [before, after] = small ? [66, 58] : [Math.min(256, width * 0.22), 124]
  const x = [before, Math.round(before + (width - before - after) * 0.44), width - after] as const
  const pieces = sources.flatMap((source, row) =>
    items.flatMap((item, at) =>
      OUTCOMES.map(outcome => ({
        source,
        item,
        row,
        at,
        outcome,
        value: sum(
          source.learners.map(learner => {
            const mark = markOf(module, learner, item.key)
            return outcome === 'earned' ? mark.earned : lostOf(mark)
          }),
        ),
      })),
    ),
  )
  const total = (test: (piece: (typeof pieces)[number]) => boolean) => sum(pieces.filter(test).map(piece => piece.value))
  const left = column(
    sources.map((_, row) => total(piece => piece.row === row)),
    height,
  )
  const middle = column(
    items.map((_, at) => total(piece => piece.at === at)),
    height,
    ITEM_GAP,
  )
  const right = column(
    OUTCOMES.map(outcome => total(piece => piece.outcome === outcome)),
    height,
  )
  const start = new Map(pieces.map(piece => [piece, take(left[piece.row], piece.value)]))
  const inside = new Map(
    OUTCOMES.flatMap(outcome => pieces.filter(piece => piece.outcome === outcome)).map(piece => [
      piece,
      take(middle[piece.at], piece.value),
    ]),
  )
  const end = new Map(
    items
      .flatMap((_, at) => pieces.filter(piece => piece.at === at))
      .map(piece => [piece, take(right[OUTCOMES.indexOf(piece.outcome)], piece.value)]),
  )
  const none: [number, number] = [0, 0]
  const ribbons: Ribbon[] = pieces
    .filter(piece => piece.value > 0)
    .map(piece => {
      const [from, via, to] = [start.get(piece) ?? none, inside.get(piece) ?? none, end.get(piece) ?? none]
      return {
        source: piece.source.key,
        item: piece.item.key,
        outcome: piece.outcome,
        value: piece.value,
        early: band(x[0], x[1], from, via),
        late: band(x[1] + BAR, x[2], via, to),
        lane: { from, via, to, outcome: piece.outcome, value: piece.value },
      }
    })
  return { sources, height, x, left, middle, right, ribbons, small }
}

export const MarkFlow = memo(function MarkFlow({ module, open, onOpen }: { module: Module; open: string; onOpen: (id: string) => void }) {
  const { t, num, digits, site } = useWords()
  const [holder, width] = useWidth<HTMLDivElement>()
  const [focus, setFocus] = useState<Focus | null>(null)
  const [playing, setPlaying] = useState(true)
  const made = useMemo(() => (width ? plan(module, width) : null), [module, width])
  const on = (ribbon: Ribbon) => !focus || ribbon[focus.kind] === focus.key
  const watch = (kind: Focus['kind'], key: string, title: string) => ({
    onPointerEnter: () => {
      setFocus({ kind, key, title })
    },
    onPointerLeave: () => {
      setFocus(null)
    },
    onFocus: () => {
      setFocus({ kind, key, title })
    },
    onBlur: () => {
      setFocus(null)
    },
    className: focus && !made?.ribbons.some(ribbon => on(ribbon) && ribbon[kind] === key) ? 'off' : '',
  })
  const place = (block: Block | undefined) => ({ top: (block?.top ?? 0) + (block?.size ?? 0) / 2 })
  const lit = made?.ribbons.filter(on) ?? []
  const lanes = made?.ribbons.map(ribbon => ({ ...ribbon.lane, lit: on(ribbon) })) ?? []
  const counted =
    made?.sources.filter(source => focus?.kind !== 'source' || source.key === focus.key).flatMap(source => source.learners) ?? []
  const worth = (outcome: Outcome) => sum(lit.filter(ribbon => ribbon.outcome === outcome).map(ribbon => ribbon.value))
  const [earned, lost] = [worth('earned'), worth('lost')]
  return (
    <section id="flow" className="flow" aria-labelledby="flow-heading">
      <header>
        <div>
          <h2 id="flow-heading" className="titled">
            <span className="well">
              <Icon name="route" />
            </span>
            {t('flow.title')}
          </h2>
          <p>{t('flow.text')}</p>
        </div>
        {!calm() && (
          <Button
            look="quiet"
            className="sunk"
            icon={playing ? 'pause' : 'play'}
            aria-label={t(playing ? 'flow.pause' : 'flow.play')}
            data-tip={t(playing ? 'flow.pause' : 'flow.play')}
            data-testid="flow-pause"
            onClick={() => {
              setPlaying(!playing)
            }}
          />
        )}
      </header>
      <div ref={holder} className="mark-flow" style={{ height: made?.height ?? 420 }}>
        {made && (
          <>
            <svg width={width} height={made.height} aria-hidden="true">
              {made.ribbons.map(ribbon => (
                <g
                  key={`${ribbon.source}/${ribbon.item}/${ribbon.outcome}`}
                  className={`ribbon ${ribbon.outcome} ${focus ? (on(ribbon) ? 'on' : 'off') : ''}`}
                >
                  <path className="early" d={ribbon.early} />
                  <path className="late" d={ribbon.late} />
                </g>
              ))}
              {made.left.map((block, at) => (
                <rect key={`l${at}`} x={made.x[0] - BAR} y={block.top} width={BAR} height={block.size} />
              ))}
              {made.middle.map((block, at) => (
                <rect key={`m${at}`} x={made.x[1]} y={block.top} width={BAR} height={block.size} />
              ))}
              {made.right.map((block, at) => (
                <rect key={`r${at}`} className={OUTCOMES[at]} x={made.x[2]} y={block.top} width={BAR} height={block.size} />
              ))}
            </svg>
            <Dots lanes={lanes} x={made.x} width={width} height={made.height} playing={playing} />
            <ul className="from" style={{ width: made.x[0] - BAR - 8 }}>
              {made.sources.map((source, at) => {
                const learner = source.learners.length === 1 ? source.learners[0] : undefined
                return (
                  <li key={source.key} style={place(made.left[at])}>
                    <button
                      type="button"
                      {...watch('source', source.key, source.title)}
                      data-testid={`flow-source-${at}`}
                      aria-current={learner?.id === open || undefined}
                      aria-label={learner ? t('report.of', { name: source.title }) : source.title}
                      onClick={() => {
                        if (learner) onOpen(learner.id)
                      }}
                    >
                      {learner ? <Avatar name={learner.name} repo={learner.repo} /> : <Icon name="medal" />}
                      <span>
                        <b>{made.small ? source.short : source.title}</b>
                        {learner && <small>{num(learner.percent)}%</small>}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <ul className="through" style={{ left: made.x[1] + BAR / 2 }}>
              {module.scoring.items.map((item, at) => (
                <li key={item.key} style={place(made.middle[at])}>
                  <button type="button" {...watch('item', item.key, item.title)} data-testid={`flow-item-${item.key}`}>
                    <Icon name={itemIcon(site, item.key)} />
                    <span>{item.short ?? item.title}</span>
                  </button>
                </li>
              ))}
            </ul>
            <ul className="to" style={{ left: made.x[2] + BAR + 8 }}>
              {OUTCOMES.map((outcome, at) => (
                <li key={outcome} style={place(made.right[at])}>
                  <button type="button" {...watch('outcome', outcome, t(outcome))} data-testid={`flow-${outcome}`} data-outcome={outcome}>
                    <b>{num(sum(made.ribbons.filter(ribbon => ribbon.outcome === outcome).map(ribbon => ribbon.value)))}</b>
                    <span>{t(outcome)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <dl className="tally" aria-live="polite">
        <div>
          <dt>{t('flow.showing')}</dt>
          <dd>{focus?.title ?? t('flow.all')}</dd>
        </div>
        <div className="tone-green">
          <dt>{t('earned')}</dt>
          <dd>{num(earned)}</dd>
        </div>
        <div className="tone-red">
          <dt>{t('lost')}</dt>
          <dd>{num(lost)}</dd>
        </div>
        <div>
          <dt>{t('flow.share')}</dt>
          <dd>{num(earned + lost ? (earned / (earned + lost)) * 100 : 0)}%</dd>
        </div>
        <div>
          <dt>{t('passed')}</dt>
          <dd>
            {digits(counted.filter(learner => learner.passed).length)}/{digits(counted.length)}
          </dd>
        </div>
      </dl>
    </section>
  )
})
