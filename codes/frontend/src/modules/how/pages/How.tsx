import '@/styles/how.css'
import { use, useState } from 'react'
import { ask } from '@/lib/api'
import { toneOf } from '@/lib/results'
import type { How as HowData, Rules, Status } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Button } from '@/components/ui/button'
import { StatusIcon } from '@/components/ui/icon'
import { useTitle } from '@/lib/dom'
import { Gloss } from '@/components/ui/tip'
import { FlowDiagram } from '@/modules/how/components/FlowDiagram'

const LAYERS = ['conf', 'repo', 'module', 'learner'] as const
const NOTES = { settings: 3, quick: 4, safe: 4 } as const

function Detail({ how, open, onOpen }: { how: HowData; open: string; onOpen: (key: string) => void }) {
  const { t, site } = useWords()
  const order = site.flow.stages.flat()
  const at = order.indexOf(open)
  const stop = how.stops[open]
  if (!stop) return null
  const [before, after] = [order[at - 1], order[at + 1]]
  return (
    <section className="detail" aria-live="polite" aria-labelledby="detail-title">
      <div key={open} className="detail-body">
        <h2 id="detail-title">{stop.title}</h2>
        <p className="what">
          <Gloss>{stop.what}</Gloss>
        </p>
        <ol>
          {stop.steps.map(step => (
            <li key={step}>
              <Gloss>{step}</Gloss>
            </li>
          ))}
        </ol>
      </div>
      <div className="detail-side">
        <dl>
          {stop.facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{Array.isArray(value) ? value.map(one => <code key={one}>{one}</code>) : value}</dd>
            </div>
          ))}
        </dl>
        <div className="walk">
          <Button
            icon="prev"
            disabled={!before}
            data-testid="how-previous"
            onClick={() => {
              if (before) onOpen(before)
            }}
          >
            {(before && how.stops[before]?.title) ?? t('previous')}
          </Button>
          <Button
            icon="next"
            disabled={!after}
            className="to-next"
            data-testid="how-next"
            onClick={() => {
              if (after) onOpen(after)
            }}
          >
            {(after && how.stops[after]?.title) ?? t('next')}
          </Button>
        </div>
      </div>
    </section>
  )
}

/* An invented learner: the first must-pass item with parts passed two of three, the last item did not apply. */
function exampleOf(rules: Rules) {
  const partial = rules.items.find(item => item.key === 'lint') ?? rules.items[0]
  const skipped = rules.items.find(item => item.key === 'docker') ?? rules.items[rules.items.length - 1]
  const share = { ratio: 2 / 3, half: 0.5, none: 0 }[rules.partial]
  return rules.items.map(item => {
    const status: Status = item === partial ? 'partial' : item === skipped ? 'na' : 'pass'
    return { item, status, earned: item.marks * (status === 'partial' ? share : status === 'na' ? 0 : 1) }
  })
}

function Scoring({ rules }: { rules: Rules }) {
  const { t, num, digits } = useWords()
  const rows = exampleOf(rules)
  const total = rows.reduce((sum, row) => sum + row.item.marks, 0)
  const earned = rows.reduce((sum, row) => sum + row.earned, 0)
  const percent = total ? (earned / total) * 100 : 0
  const band = [...rules.bands].sort((one, two) => two.min - one.min).find(one => percent >= one.min)
  const partial = rows.find(row => row.status === 'partial')
  return (
    <section className="how-part" aria-labelledby="score-title">
      <h2 id="score-title">{t('how.score')}</h2>
      <p className="lead">
        {t('how.score.text')} <code>config/scoring.yml</code>
      </p>
      <div className="kinds">
        {Object.entries(rules.categories).map(([key, kind]) => {
          const mine = rules.items.filter(item => item.category === key)
          return (
            <div key={key} className={toneOf(kind.tone)}>
              <h3>
                {kind.title}
                <span>{t('marks.n', { n: mine.reduce((sum, item) => sum + item.marks, 0) })}</span>
              </h3>
              <p>{kind.note}</p>
              <ul>
                {mine.map(item => (
                  <li key={item.key}>
                    <span>{item.title}</span>
                    <b>{num(item.marks)}</b>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
      <div className="score-grid">
        <div>
          <h3>{t('how.earns')}</h3>
          <ul className="earns">
            {Object.entries(rules.statuses).map(([key, status]) => (
              <li key={key}>
                <StatusIcon status={key as Status} />
                <b>{status.title}</b>
                <span>{t(key === 'partial' ? `how.earns.${rules.partial}` : `how.earns.${key}`)}</span>
              </li>
            ))}
          </ul>
          <h3>{t('bands')}</h3>
          <p className="bands">
            {rules.bands.map(one => (
              <span key={one.title} className={`chip ${toneOf(one.tone)}`}>
                {one.title} {digits(one.min)}%+
              </span>
            ))}
          </p>
        </div>
        <div className="scroll">
          <table className="plain">
            <caption>{t('how.example')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('item')}</th>
                <th scope="col">{t('result')}</th>
                <th scope="col">{t('earned')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.item.key}>
                  <td>{row.item.title}</td>
                  <td>
                    <span className="with-icon">
                      <StatusIcon status={row.status} />
                      {rules.statuses[row.status].title}
                    </span>
                  </td>
                  <td>{t('of', { a: row.earned, b: row.item.marks })}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{t('total')}</th>
                <td>{band?.title}</td>
                <td>{num(percent)}%</td>
              </tr>
            </tfoot>
          </table>
          <p className="note">{t('how.example.note', { item: partial?.item.title ?? '', earns: t(`how.earns.${rules.partial}`) })}</p>
        </div>
      </div>
    </section>
  )
}

const Pairs = ({ name }: { name: 'quick' | 'safe' }) => {
  const { t } = useWords()
  return (
    <div>
      <h2>{t(`how.${name}`)}</h2>
      <dl>
        {Array.from({ length: NOTES[name] }, (_, at) => (
          <div key={at}>
            <dt>{t(`how.${name}.${at + 1}`)}</dt>
            <dd>
              <Gloss>{t(`how.${name}.${at + 1}.text`)}</Gloss>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export default function How() {
  const { t, lang, site } = useWords()
  const how = use(ask('how', lang))
  const [open, setOpen] = useState(site.flow.stages[0]?.[0] ?? '')
  useTitle(`${t('nav.route')} · ${t('app')}`)
  return (
    <main className="wrap how" id="page">
      <header className="page-head">
        <h1>{t('how.title')}</h1>
        <p>{t('how.lede')}</p>
      </header>
      <FlowDiagram how={how} open={open} onOpen={setOpen} />
      <Detail how={how} open={open} onOpen={setOpen} />
      <Scoring rules={how.scoring} />
      <section className="how-part" aria-labelledby="settings-title">
        <h2 id="settings-title">{t('how.settings')}</h2>
        <p className="lead">{t('how.settings.text')}</p>
        <div className="layers">
          <ol>
            {LAYERS.map((key, at) => (
              <li key={key} style={{ '--at': at }}>
                <b>{t(`how.layer.${key}`)}</b>
                <span>{t(`how.layer.${key}.text`)}</span>
              </li>
            ))}
          </ol>
          <ul>
            {Array.from({ length: NOTES.settings }, (_, at) => (
              <li key={at}>{t(`how.settings.${at + 1}`)}</li>
            ))}
          </ul>
        </div>
      </section>
      <section className="how-part pair">
        <Pairs name="quick" />
        <Pairs name="safe" />
      </section>
    </main>
  )
}
