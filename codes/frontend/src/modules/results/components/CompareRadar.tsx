// The picked learners as shapes over the items: where one reaches further than the other.
import { Radar, type RadarSeries } from '@/components/charts/Radar'
import type { Learner, Module } from '@/lib/dto'
import { markOf, shortName, isWeighed, statusWord } from '@/lib/results'
import { useWords } from '@/lib/words'

/** More shapes than this hide each other; the table under them has everyone. */
const MOST = 4

export function CompareRadar({ module, learners }: { module: Module; learners: readonly Learner[] }) {
  const { translate, list } = useWords()
  const shown = learners.slice(0, MOST)
  const { items } = module.scoring
  if (items.length < 3) return null
  const series = shown.map((learner, index): RadarSeries => {
    const marks = items.map(item => markOf(module, learner, item.key))
    return {
      key: learner.id,
      label: shortName(learner.name, shown),
      hue: `hue-chart-${index + 1}`,
      shares: marks.map(mark => (mark.marks ? mark.earned / mark.marks : 0)),
      text: (_share, place) => {
        const mark = marks[place]
        if (!mark) return ''
        return isWeighed(mark) ? translate('of', { a: mark.earned, b: mark.marks }) : statusWord(module, mark.status)
      },
    }
  })
  return (
    <figure className="radar-box">
      <Radar
        label={translate('compare.radar', { who: list(series.map(one => one.label)) })}
        axes={items.map(item => ({ key: item.key, label: item.title, says: item.title }))}
        series={series}
      />
      <p className="key">
        {series.map(one => (
          <span key={one.key}>
            <i className={one.hue} />
            {one.label}
          </span>
        ))}
      </p>
      {learners.length > MOST && <p className="note">{translate('compare.radar.first', { n: MOST })}</p>}
    </figure>
  )
}
