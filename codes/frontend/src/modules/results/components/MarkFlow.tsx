// Where every mark went: learners on the left, the scored items in the middle, earned and lost on the right. Pointing
// at a learner, an item or an outcome quiets the rest, and the figures under it follow.
import { measured } from '@/lib/measured'
import { sum } from '@/lib/numbers'
import { memo, useId, useMemo, useState } from 'react'
import { isJoined } from '@/lib/joined'
import { bandsOf, itemIcon, lostOf, markOf, nameParts, shortName } from '@/lib/results'
import type { Learner, Module } from '@/lib/dto'
import { useWidth } from '@/lib/width'
import { useWords } from '@/lib/words'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { calm } from '@/lib/dom'
import { warm } from '@/lib/warmth'
import { Hint } from '@/components/charts/Hint'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { Dots, type Lane } from '@/modules/results/components/Dots'

const MOST_FACES = 12
const MOST_TALL = 72
const GAP = 8
const ITEM_GAP = 14
/** A name with its marks under it. */
const FACE = 40
const BAR = 6
const OUTCOMES = ['earned', 'lost'] as const
type Outcome = (typeof OUTCOMES)[number]
const END_HUE = { earned: 'hue-green', lost: 'hue-red' } as const
interface Source {
  key: string
  title: string
  short: string
  learners: Learner[]
  /** as warm as its share of the marks */
  hue: string
}
interface Block {
  top: number
  size: number
  scale: number
  used: number
}
interface Ribbon {
  source: string
  row: number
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

/* One source per learner, the highest first; a large group is gathered into its bands so the picture stays readable. */
const hueOf = (learners: Learner[]) => warm(sum(learners.map(learner => learner.percent)) / learners.length / 100)
function sourcesOf(module: Module): Source[] {
  const learners = [...module.learners].sort((one, other) => other.percent - one.percent)
  if (learners.length <= MOST_FACES)
    return learners.map(learner => ({
      key: learner.id,
      title: nameParts(learner.name).name,
      short: shortName(learner.name, learners),
      learners: [learner],
      hue: hueOf([learner]),
    }))
  return bandsOf(module)
    .map(band => ({ title: band.title, learners: learners.filter(learner => learner.band === band.title) }))
    .filter(band => band.learners.length)
    .map(band => ({ key: band.title, short: band.title, ...band, hue: hueOf(band.learners) }))
}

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
  const weights = sources.map(source => sum(source.learners.map(learner => learner.total)))
  const lightest = GAP * (sources.length - 1) + (sum(weights) / Math.min(...weights)) * (FACE - GAP)
  const height = Math.max(
    small ? 440 : 400,
    sources.length * (small ? 46 : 44),
    items.length * 43,
    Math.min(lightest, sources.length * MOST_TALL),
  )
  const [before, after] = small ? [84, 58] : [Math.min(256, Math.max(176, width * 0.22)), 124]
  const x = [before, Math.round(before + (width - before - after) * 0.44), width - after] as const
  const pieces = sources.flatMap((source, row) =>
    items.flatMap((item, index) =>
      OUTCOMES.map(outcome => ({
        source,
        item,
        row,
        at: index,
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
    items.map((_, index) => total(piece => piece.at === index)),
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
      .flatMap((_, index) => pieces.filter(piece => piece.at === index))
      .map(piece => [piece, take(right[OUTCOMES.indexOf(piece.outcome)], piece.value)]),
  )
  const none: [number, number] = [0, 0]
  const ribbons: Ribbon[] = pieces
    .filter(piece => piece.value > 0)
    .map(piece => {
      const [from, via, to] = [start.get(piece) ?? none, inside.get(piece) ?? none, end.get(piece) ?? none]
      return {
        source: piece.source.key,
        row: piece.row,
        item: piece.item.key,
        outcome: piece.outcome,
        value: piece.value,
        early: band(x[0], x[1], from, via),
        late: band(x[1] + BAR, x[2], via, to),
        lane: { from, via, to, hues: [piece.source.hue, END_HUE[piece.outcome]], value: piece.value },
      }
    })
  return { sources, height, x, left, middle, right, ribbons, small }
}

/** A stream leaves its bank in full colour and thins out on its way to the items. */
const Melt = ({ id, hue, from, to }: { id: string; hue: string; from: number; to: number }) => (
  <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={from} x2={to} className={`inked-by ${hue}`}>
    <stop className="melt-full" />
    <stop className="melt-thin" offset="1" />
  </linearGradient>
)
const Bank = ({ x, block, hue }: { x: number; block: Block | undefined; hue?: string | undefined }) => (
  <rect x={x} y={block?.top ?? 0} width={BAR} height={block?.size ?? 0} rx={BAR / 2} className={hue && `filled ${hue}`} />
)

export const MarkFlow = memo(function MarkFlow({ module, open, onOpen }: { module: Module; open: string; onOpen: (id: string) => void }) {
  const { translate, num, digits, site } = useWords()
  const [holder, width] = useWidth<HTMLDivElement>()
  const id = useId()
  const [focus, setFocus] = useState<Focus | null>(null)
  const [playing, setPlaying] = useState(true)
  const made = useMemo(() => (width ? plan(module, width) : null), [module, width])
  const isLit = (ribbon: Ribbon) => !focus || ribbon[focus.kind] === focus.key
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
    className: focus && !made?.ribbons.some(ribbon => isLit(ribbon) && ribbon[kind] === key) ? 'off' : '',
  })
  const place = (block: Block | undefined) => ({ className: 'px-top', ...measured({ top: (block?.top ?? 0) + (block?.size ?? 0) / 2 }) })
  const lit = made?.ribbons.filter(isLit) ?? []
  const lanes = made?.ribbons.map(ribbon => ({ ...ribbon.lane, lit: isLit(ribbon) })) ?? []
  const counted =
    made?.sources.filter(source => focus?.kind !== 'source' || source.key === focus.key).flatMap(source => source.learners) ?? []
  const worth = (outcome: Outcome) => sum(lit.filter(ribbon => ribbon.outcome === outcome).map(ribbon => ribbon.value))
  const [earned, lost] = [worth('earned'), worth('lost')]
  const shareOf = (item: string) => {
    const inside = made?.ribbons.filter(ribbon => ribbon.item === item) ?? []
    const all = sum(inside.map(ribbon => ribbon.value))
    return all ? (sum(inside.filter(ribbon => ribbon.outcome === 'earned').map(ribbon => ribbon.value)) / all) * 100 : 0
  }
  return (
    <section id="flow" className="flow" aria-labelledby="flow-heading">
      <header>
        <div>
          <h2 id="flow-heading" className="titled">
            <span className="well">
              <Icon name="route" />
            </span>
            {translate('flow.title')}
            <Hint name="flow" title={translate('flow.title')} />
          </h2>
          <p>{translate(isJoined(module) ? 'flow.text.all' : 'flow.text')}</p>
        </div>
        {!calm() && (
          <Button
            look="quiet"
            className="sunk"
            icon={playing ? 'pause' : 'play'}
            aria-label={translate(playing ? 'flow.pause' : 'flow.play')}
            data-tip={translate(playing ? 'flow.pause' : 'flow.play')}
            data-testid="flow-pause"
            onClick={() => {
              setPlaying(!playing)
            }}
          />
        )}
      </header>
      <div ref={holder} className="mark-flow px-tall" {...measured({ tall: made?.height ?? 420 })}>
        {made && (
          <>
            <svg width={width} height={made.height} aria-hidden="true">
              <defs>
                {made.sources.map((source, row) => (
                  <Melt key={source.key} id={`${id}-${row}`} hue={source.hue} from={made.x[0]} to={made.x[1]} />
                ))}
                {OUTCOMES.map(outcome => (
                  <Melt key={outcome} id={`${id}-${outcome}`} hue={END_HUE[outcome]} from={made.x[2]} to={made.x[1]} />
                ))}
              </defs>
              {made.ribbons.map(ribbon => (
                <g
                  key={`${ribbon.source}/${ribbon.item}/${ribbon.outcome}`}
                  className={`ribbon ${focus ? (isLit(ribbon) ? 'on' : 'off') : ''}`}
                >
                  <path d={ribbon.early} fill={`url(#${id}-${ribbon.row})`} />
                  <path d={ribbon.late} fill={`url(#${id}-${ribbon.outcome})`} />
                </g>
              ))}
              {made.left.map((block, index) => (
                <Bank key={made.sources[index]?.key ?? index} x={made.x[0] - BAR} block={block} hue={made.sources[index]?.hue} />
              ))}
              {made.middle.map((block, index) => (
                <Bank key={module.scoring.items[index]?.key ?? index} x={made.x[1]} block={block} />
              ))}
              {OUTCOMES.map((outcome, index) => (
                <Bank key={outcome} x={made.x[2]} block={made.right[index]} hue={END_HUE[outcome]} />
              ))}
            </svg>
            <Dots lanes={lanes} x={made.x} width={width} height={made.height} playing={playing} />
            <ul className="from px-wide" {...measured({ breadth: made.x[0] - BAR - 8 })}>
              {made.sources.map((source, index) => {
                const learner = source.learners.length === 1 ? source.learners[0] : undefined
                const shown = made.small ? source.short : source.title
                return (
                  <li key={source.key} {...place(made.left[index])}>
                    <button
                      type="button"
                      {...watch('source', source.key, source.title)}
                      data-testid={`flow-source-${index}`}
                      aria-current={learner?.id === open || undefined}
                      aria-label={learner && `${shown} ${num(learner.percent)}%, ${translate('report.of', { name: source.title })}`}
                      onClick={() => {
                        if (learner) onOpen(learner.id)
                      }}
                    >
                      {learner ? <Avatar name={learner.name} repo={learner.repo} /> : <Icon name="medal" />}
                      <span>
                        <b>{shown}</b>
                        {learner && (
                          <small>
                            <Rolling text={`${num(learner.percent)}%`} />
                          </small>
                        )}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <ul className="through px-left" {...measured({ left: made.x[1] + BAR / 2 })}>
              {module.scoring.items.map((item, index) => (
                <li key={item.key} {...place(made.middle[index])}>
                  <button type="button" {...watch('item', item.key, item.title)} data-testid={`flow-item-${item.key}`}>
                    <Icon name={itemIcon(site, item.key)} />
                    <span>{item.title}</span>
                    <small>
                      <Rolling text={`${num(shareOf(item.key))}%`} />
                    </small>
                  </button>
                </li>
              ))}
            </ul>
            <ul className="to px-left" {...measured({ left: made.x[2] + BAR + 8 })}>
              {OUTCOMES.map((outcome, index) => (
                <li key={outcome} {...place(made.right[index])}>
                  <button
                    type="button"
                    {...watch('outcome', outcome, translate(outcome))}
                    data-testid={`flow-${outcome}`}
                    data-outcome={outcome}
                  >
                    <b>
                      <Rolling text={num(sum(made.ribbons.filter(ribbon => ribbon.outcome === outcome).map(ribbon => ribbon.value)))} />
                    </b>
                    <span>{translate(outcome)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <dl className="tally" aria-live="polite">
        <div>
          <dt>
            <Icon name="eye" />
            {translate('flow.showing')}
          </dt>
          <dd>{focus?.title ?? translate('flow.all')}</dd>
        </div>
        <div className="tone-green">
          <dt>
            <Icon name="star" />
            {translate('earned')}
          </dt>
          <dd>
            <Rolling text={num(earned)} />
          </dd>
        </div>
        <div className="tone-red">
          <dt>
            <Icon name="s-na" />
            {translate('lost')}
          </dt>
          <dd>
            <Rolling text={num(lost)} />
          </dd>
        </div>
        <div>
          <dt>
            <Icon name="percent" />
            {translate('flow.share')}
          </dt>
          <dd>
            <Rolling text={`${num(earned + lost ? (earned / (earned + lost)) * 100 : 0)}%`} />
          </dd>
        </div>
        <div>
          <dt>
            <Icon name="passed" />
            {translate('passed')}
          </dt>
          <dd>
            <Rolling text={`${digits(counted.filter(learner => learner.passed).length)}/${digits(counted.length)}`} />
          </dd>
        </div>
      </dl>
    </section>
  )
})
