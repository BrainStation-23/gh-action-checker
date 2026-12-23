// The shares that say how the work with AI went, over every repo shown.
import { sum } from '@/lib/numbers'
import { Dial } from '@/components/charts/Dial'
import { Panel } from '@/components/charts/panel'
import { useWords } from '@/lib/words'
import { useShare } from '@/modules/activity/components/Panels'
import type { Row } from '@/modules/activity/lib/activity'
import { keptOf, rulesOf } from '@/modules/activity/lib/ai'

const part = (some: number, all: number) => (all ? some / all : 0)

export function AiDials({ rows }: { rows: readonly Row[] }) {
  const { translate, full, site } = useWords()
  const share = useShare()
  const repos = rows.map(row => row.repo)
  const rules = rows.flatMap(row => rulesOf(row.learner, site.instructions))
  const [signed, commits] = [sum(repos.map(repo => repo.signed)), sum(repos.map(repo => repo.commits))]
  const [wrong, checked] = [sum(repos.map(repo => repo.claims.wrong)), sum(repos.map(repo => repo.claims.checked))]
  const roads = repos.flatMap(repo => repo.stages.slice(0, 1))
  const [staged, stages] = [sum(roads.map(road => road.done)), sum(roads.map(road => road.of))]
  const [ticked, boxes] = [sum(repos.map(repo => repo.boxes.done)), sum(repos.map(repo => repo.boxes.of))]
  const kept = keptOf(rules)
  const dials = [
    { key: 'ai.followed', term: 'instructions', hue: 'hue-green', share: part(kept, rules.length), a: kept, b: rules.length },
    { key: 'ai.right', term: 'hallucination', hue: 'hue-chart-2', share: part(checked - wrong, checked), a: wrong, b: checked },
    { key: 'ai.staged', term: '', hue: 'hue-tile-sky', share: part(staged, stages), a: staged, b: stages },
    { key: 'ai.ticked', term: '', hue: 'hue-tile-violet', share: part(ticked, boxes), a: ticked, b: boxes },
    { key: 'ai.signed', term: 'signed', hue: 'hue-dawn', share: part(signed, commits), a: signed, b: commits },
  ]
  return (
    <Panel id="ai" wide icon="gauge" title={translate('ai.dials')} note={translate('ai.dials.text')}>
      <div className="ring-dials">
        {dials.map(dial => {
          const note = translate(`${dial.key}.note`, { a: full(dial.a), b: full(dial.b) })
          return (
            <Dial
              key={dial.key}
              share={dial.share}
              figure={share(dial.share)}
              label={translate(dial.key)}
              note={note}
              hue={dial.hue}
              {...(dial.term && { term: dial.term })}
              card={{ title: translate(dial.key), value: share(dial.share), note }}
            />
          )
        })}
      </div>
    </Panel>
  )
}
