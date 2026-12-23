// Every scored item with a result the reader can change. The marks, the band and the pass decision follow at once.
import { useMemo, useState } from 'react'
import { Gauge } from '@/components/charts/Gauge'
import { Panel } from '@/components/charts/panel'
import { Band } from '@/components/ui/band'
import { Button } from '@/components/ui/button'
import { Icon, StatusIcon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import type { Item, Rules, Status } from '@/lib/dto'
import { measured } from '@/lib/measured'
import { isEnough, itemIcon, passRule } from '@/lib/results'
import { warm, warmHue } from '@/lib/warmth'
import { useWords } from '@/lib/words'

const TURNS: readonly Status[] = ['pass', 'partial', 'fail', 'na']
/** A good repo that has not passed yet: a linter still complains, and there is nothing for Docker to build. */
const START: Readonly<Record<string, Status>> = { lint: 'partial', docker: 'na' }
/** What a partial result is worth: the picture has two of three parts passed. */
const PARTIAL: Readonly<Record<Rules['partial'], number>> = { ratio: 2 / 3, half: 0.5, none: 0 }

/** Whether an item is needed to pass, or earns marks on top. */
const signOf = (required: boolean | undefined) => (required ? 'flag' : 'plus')

/** What the two signs on the items mean, and how many marks lie in each kind. */
function Kinds({ rules }: { rules: Rules }) {
  const { translate } = useWords()
  return (
    <ul className="kinds">
      {Object.entries(rules.categories).map(([key, kind]) => {
        const marks = rules.items.filter(item => item.category === key).reduce((sum, item) => sum + item.marks, 0)
        if (!marks) return null
        return (
          <li key={key} data-tip={`${kind.title}: ${kind.note ?? ''}`}>
            <Icon name={signOf(kind.required)} />
            <b>{kind.title}</b>
            {translate('marks.n', { n: marks })}
          </li>
        )
      })}
    </ul>
  )
}

interface TileProps {
  item: Item
  status: Status
  /** how much of its marks it earns */
  share: number
  /** its marks beside the most an item has */
  size: number
  rules: Rules
  onTurn: () => void
}
function Tile({ item, status, share, size, rules, onTurn }: TileProps) {
  const { num, site } = useWords()
  const kind = rules.categories[item.category]
  return (
    <li id={`item-${item.key}`}>
      <button
        type="button"
        className={`try ${status}`}
        {...measured({ hue: warmHue(size), full: share })}
        data-testid={`try-${item.key}`}
        onClick={onTurn}
      >
        <i className="level" aria-hidden="true" />
        <span className="signs">
          <Icon name={itemIcon(site, item.key)} />
          {kind && (
            <span className="kind" data-tip={`${kind.title}: ${kind.note ?? ''}`}>
              <Icon name={signOf(kind.required)} />
            </span>
          )}
        </span>
        <b>{item.title}</b>
        <span className="won">
          <Rolling text={num(item.marks * share)} />
          <small>/{num(item.marks)}</small>
        </span>
        <span className="result">
          <StatusIcon status={status} />
          {rules.statuses[status].title}
        </span>
      </button>
    </li>
  )
}

export function TryMarks({ rules }: { rules: Rules }) {
  const words = useWords()
  const { translate, num, digits } = words
  const [picked, setPicked] = useState(START)
  const { rows, percent, needs } = useMemo(() => {
    const most = Math.max(1, ...rules.items.map(item => item.marks))
    const rows = rules.items.map(item => {
      const status = picked[item.key] ?? 'pass'
      const share = status === 'pass' ? 1 : status === 'partial' ? PARTIAL[rules.partial] : 0
      return { item, status, share, size: item.marks / most }
    })
    const total = rows.reduce((sum, { item }) => sum + item.marks, 0)
    const earned = rows.reduce((sum, { item, share }) => sum + item.marks * share, 0)
    const needs = rows.filter(({ item, status }) => rules.categories[item.category]?.required && status !== 'pass' && status !== 'na')
    return { rows, needs, percent: total ? (earned / total) * 100 : 0 }
  }, [rules, picked])
  const bands = useMemo(() => [...rules.bands].sort((one, two) => two.min - one.min), [rules])
  const band = bands.find(one => percent >= one.min)
  const short = isEnough(rules, percent) ? [] : [translate('pass.marks', { n: rules.pass })]
  const missing = [...short, ...needs.map(({ item }) => item.title)]
  return (
    <Panel id="try" icon="medal" title={translate('how.try')} note={`${passRule(rules, words)} ${translate('how.try.text')}`} wide>
      <div className="try-out">
        <div>
          <Kinds rules={rules} />
          <ul className="tries">
            {rows.map(row => (
              <Tile
                key={row.item.key}
                {...row}
                rules={rules}
                onTurn={() => {
                  setPicked(all => ({ ...all, [row.item.key]: TURNS[(TURNS.indexOf(row.status) + 1) % TURNS.length] ?? 'pass' }))
                }}
              />
            ))}
          </ul>
        </div>
        <div className="verdict" aria-live="polite">
          <Gauge
            share={percent / 100}
            figure={num(percent)}
            note={band?.title ?? ''}
            hue={warm(percent / 100)}
            card={{ title: translate('total'), value: `${num(percent)}%`, note: band?.title ?? '' }}
          />
          <p className={missing.length ? 'ruling no' : 'ruling'}>
            <Icon name={missing.length ? 's-fail' : 's-pass'} className={`st ${missing.length ? 'fail' : 'pass'}`} />
            {missing.length ? translate('how.try.no', { items: words.list(missing) }) : translate('how.try.pass')}
          </p>
          <p className="bands">
            {bands.map(one => (
              <span key={one.title} data-now={one === band || undefined}>
                <Band tone={one.tone}>
                  {one.title} {digits(one.min)}+
                </Band>
              </span>
            ))}
          </p>
          <Button
            look="quiet"
            icon="undo"
            data-testid="try-again"
            onClick={() => {
              setPicked(START)
            }}
          >
            {translate('how.try.again')}
          </Button>
        </div>
      </div>
    </Panel>
  )
}
