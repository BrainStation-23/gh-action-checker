// The stages of a method in one repo as a road, and the boxes ticked in its plans.
import { useState } from 'react'
import { DotMeter } from '@/components/charts/DotMeter'
import { Gauge } from '@/components/charts/Gauge'
import { Panel } from '@/components/charts/panel'
import { Road, type Stop } from '@/components/charts/Road'
import { Segments } from '@/components/ui/segments'
import type { RepoActivity, Road as StageList } from '@/lib/dto'
import { STATE_ICON } from '@/lib/enums'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { useShare } from '@/modules/activity/components/Panels'
import { fileAt, type Href } from '@/modules/activity/components/Samples'
import { endsOf, phasesOf } from '@/modules/activity/lib/ai'

interface PartProps {
  repo: RepoActivity
  href: Href
}
const BOXES = 'var(--tile-violet)'

function useStops(): (road: StageList) => Stop[] {
  const { t, full, date } = useWords()
  return road =>
    phasesOf(road).flatMap(({ phase, stages, done }) =>
      stages.map(([name, state, , day], at) => {
        const said = t(`ai.state.${state}`)
        const note = day ? `${said}, ${date(day, 'short')}` : said
        return {
          key: `${phase}${at}`,
          label: name,
          note,
          icon: STATE_ICON[state],
          state,
          lit: state === 'done',
          ...(at === 0 && { flag: `${t(`ai.phase.${phase}`)} ${t('of', { a: full(done), b: full(stages.length) })}` }),
          card: { title: name, value: said, note: day ? date(day, 'full') : t(`ai.phase.${phase}`), icon: STATE_ICON[state] },
        }
      }),
    )
}

export function StageRoad({ repo, href }: PartProps) {
  const { t, full, digits, list } = useWords()
  const stopsOf = useStops()
  const [picked, setPicked] = useState(0)
  const road = repo.stages[picked] ?? repo.stages[0]
  if (!road) return null
  const skipped = road.list.filter(([, state]) => state === 'skipped').map(([name]) => name)
  return (
    <Panel wide hint="road-one" icon="route" title={t('ai.road.this')} note={t('ai.road.this.text')}>
      <Segments
        label={t('ai.road.which')}
        testid="learner-road"
        value={String(picked)}
        onPick={at => {
          setPicked(Number(at))
        }}
        options={repo.stages.map((_, at) => ({ value: String(at), label: `${t('ai.road.which')} ${digits(at + 1)}`, icon: 'route' }))}
      />
      <p className="chart-says">
        {t('ai.road.n', { a: full(road.done), b: full(road.of) })}
        {', '}
        <Link href={href(fileAt(repo, road.path))}>{road.path}</Link>
      </p>
      <Road stops={stopsOf(road)} label={t('ai.road.this')} />
      {skipped.length > 0 && (
        <p className="note">
          {t('ai.road.skipped', { n: skipped.length })}: {list(skipped)}
        </p>
      )}
    </Panel>
  )
}

export function Boxes({ repo, href }: PartProps) {
  const { t, full } = useWords()
  const share = useShare()
  const { boxes } = repo
  if (!boxes.of) return null
  const note = t('ai.boxes.n', { a: full(boxes.done), b: full(boxes.of) })
  const names = endsOf(boxes.list.map(([path]) => path))
  return (
    <Panel hint="boxes" icon="list" title={t('ai.boxes')} note={t('ai.boxes.text')}>
      <Gauge
        share={boxes.done / boxes.of}
        figure={share(boxes.done / boxes.of)}
        note={`${note} ${t('ai.boxes.files', { n: boxes.files })}`}
        hue={BOXES}
        card={{ title: t('ai.boxes'), value: share(boxes.done / boxes.of), note }}
      />
      <ul className="meters plans">
        {boxes.list.map(([path, done, all], at) => (
          <li key={path}>
            <Link href={href(fileAt(repo, path))} data-tip={path}>
              {names[at]}
            </Link>
            <DotMeter share={done / all} hue={BOXES} />
            <b>{t('of', { a: full(done), b: full(all) })}</b>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
