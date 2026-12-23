// The shares that say how the work with AI went, over every repo shown.
import { Dial } from '@/components/charts/Dial'
import { Panel } from '@/components/charts/panel'
import { useWords } from '@/lib/words'
import { useShare } from '@/modules/activity/components/Panels'
import type { Row } from '@/modules/activity/lib/activity'
import { keptOf, rulesOf } from '@/modules/activity/lib/ai'

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)
const part = (some: number, all: number) => (all ? some / all : 0)

export function AiDials({ rows }: { rows: readonly Row[] }) {
  const { t, full, site } = useWords()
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
    { key: 'ai.followed', term: 'instructions', hue: 'var(--green)', share: part(kept, rules.length), a: kept, b: rules.length },
    { key: 'ai.right', term: 'hallucination', hue: 'var(--chart-2)', share: part(checked - wrong, checked), a: wrong, b: checked },
    { key: 'ai.staged', term: '', hue: 'var(--tile-sky)', share: part(staged, stages), a: staged, b: stages },
    { key: 'ai.ticked', term: '', hue: 'var(--tile-violet)', share: part(ticked, boxes), a: ticked, b: boxes },
    { key: 'ai.signed', term: 'signed', hue: 'var(--dawn)', share: part(signed, commits), a: signed, b: commits },
  ]
  return (
    <Panel id="ai" wide icon="gauge" title={t('ai.dials')} note={t('ai.dials.text')}>
      <div className="ring-dials">
        {dials.map(dial => {
          const note = t(`${dial.key}.note`, { a: full(dial.a), b: full(dial.b) })
          return (
            <Dial
              key={dial.key}
              share={dial.share}
              figure={share(dial.share)}
              label={t(dial.key)}
              note={note}
              hue={dial.hue}
              {...(dial.term && { term: dial.term })}
              card={{ title: t(dial.key), value: share(dial.share), note }}
            />
          )
        })}
      </div>
    </Panel>
  )
}
