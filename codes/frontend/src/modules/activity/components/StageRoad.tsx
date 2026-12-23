// The stages of a method in one repo as a road, and the boxes ticked in its plans.
import type { RepoProps } from '@/modules/activity/lib/props'
import { useState } from 'react'
import { DotMeter } from '@/components/charts/DotMeter'
import { Gauge } from '@/components/charts/Gauge'
import { Panel } from '@/components/charts/panel'
import { Road, type Stop } from '@/components/charts/Road'
import { Segments } from '@/components/ui/segments'
import type { Road as StageList } from '@/lib/dto'
import { STATE_ICON } from '@/lib/enums'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { useShare } from '@/modules/activity/components/Panels'
import { fileAt } from '@/modules/activity/components/Samples'
import { endsOf, phasesOf } from '@/modules/activity/lib/ai'

const BOXES = 'hue-tile-violet'

function useStops(): (road: StageList) => Stop[] {
  const { translate, full, date } = useWords()
  return road =>
    phasesOf(road).flatMap(({ phase, stages, done }) =>
      stages.map(([name, state, , day], index) => {
        const said = translate(`ai.state.${state}`)
        const note = day ? `${said}, ${date(day, 'short')}` : said
        return {
          key: `${phase}${index}`,
          label: name,
          note,
          icon: STATE_ICON[state],
          state,
          lit: state === 'done',
          ...(index === 0 && { flag: `${translate(`ai.phase.${phase}`)} ${translate('of', { a: full(done), b: full(stages.length) })}` }),
          card: { title: name, value: said, note: day ? date(day, 'full') : translate(`ai.phase.${phase}`), icon: STATE_ICON[state] },
        }
      }),
    )
}

export function StageRoad({ repo, href }: RepoProps) {
  const { translate, full, digits, list } = useWords()
  const stopsOf = useStops()
  const [picked, setPicked] = useState(0)
  const road = repo.stages[picked] ?? repo.stages[0]
  if (!road) return null
  const skipped = road.list.filter(([, state]) => state === 'skipped').map(([name]) => name)
  return (
    <Panel wide hint="road-one" icon="route" title={translate('ai.road.this')} note={translate('ai.road.this.text')}>
      <Segments
        label={translate('ai.road.which')}
        testid="learner-road"
        value={String(picked)}
        onPick={place => {
          setPicked(Number(place))
        }}
        options={repo.stages.map((_, index) => ({
          value: String(index),
          label: `${translate('ai.road.which')} ${digits(index + 1)}`,
          icon: 'route',
        }))}
      />
      <p className="chart-says">
        {translate('ai.road.n', { a: full(road.done), b: full(road.of) })}
        {', '}
        <Link href={href(fileAt(repo, road.path))}>{road.path}</Link>
      </p>
      <Road stops={stopsOf(road)} label={translate('ai.road.this')} />
      {skipped.length > 0 && (
        <p className="note">
          {translate('ai.road.skipped', { n: skipped.length })}: {list(skipped)}
        </p>
      )}
    </Panel>
  )
}

export function Boxes({ repo, href }: RepoProps) {
  const { translate, full } = useWords()
  const share = useShare()
  const { boxes } = repo
  if (!boxes.of) return null
  const note = translate('ai.boxes.n', { a: full(boxes.done), b: full(boxes.of) })
  const names = endsOf(boxes.list.map(([path]) => path))
  return (
    <Panel hint="boxes" icon="list" title={translate('ai.boxes')} note={translate('ai.boxes.text')}>
      <Gauge
        share={boxes.done / boxes.of}
        figure={share(boxes.done / boxes.of)}
        note={`${note} ${translate('ai.boxes.files', { n: boxes.files })}`}
        hue={BOXES}
        card={{ title: translate('ai.boxes'), value: share(boxes.done / boxes.of), note }}
      />
      <ul className="meters plans">
        {boxes.list.map(([path, done, all], index) => (
          <li key={path}>
            <Link href={href(fileAt(repo, path))} data-tip={path}>
              {names[index]}
            </Link>
            <DotMeter share={done / all} hue={BOXES} />
            <b>{translate('of', { a: full(done), b: full(all) })}</b>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
