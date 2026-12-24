// Learners against days: who worked when, and how much.
import { useState } from 'react'
import { HeatGrid } from '@/components/charts/HeatGrid'
import { Panel } from '@/components/charts/panel'
import { Avatar } from '@/components/ui/avatar'
import { guarded } from '@/components/ui/safe'
import { Segments } from '@/components/ui/segments'
import { nameParts } from '@/lib/results'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { useBucketText } from '@/modules/activity/components/Panels'
import { amountIn, bucketsOf, METRIC_ICON, METRICS, totalOf, type Metric, type Row } from '@/modules/activity/lib/activity'

function TimelineCard({ rows }: { rows: readonly Row[] }) {
  const { translate, short, full, date } = useWords()
  const text = useBucketText()
  const [metric, setMetric] = useState<Metric>('commits')
  const buckets = bucketsOf(rows.map(row => row.repo))
  const repoOf = (id: string) => rows.find(row => row.learner.id === id)?.repo
  return (
    <Panel
      id="when"
      wide
      icon="calendar"
      {...(metric === 'commits' && { counts: 'commit' })}
      title={translate('act.days')}
      note={translate('act.days.text')}
    >
      <Segments
        label={translate('act.show')}
        testid="activity-metric"
        value={metric}
        onPick={setMetric}
        options={METRICS.map(value => ({ value, label: translate(`act.metric.${value}`), icon: METRIC_ICON[value] }))}
      />
      <HeatGrid
        label={translate('act.days')}
        className="people-days"
        rows={rows.map(({ learner }) => ({
          key: learner.id,
          says: nameParts(learner.name).name,
          label: (
            <Link href={`/learner/${learner.id}?tab=activity`} data-testid={`activity-learner-${learner.id}`}>
              <Avatar name={learner.name} repo={learner.repo} size="sm" />
              <span>{nameParts(learner.name).name}</span>
            </Link>
          ),
        }))}
        columns={buckets.map(bucket => ({ key: bucket.key, label: date(bucket.from, 'short'), says: text(bucket) }))}
        value={(id, key) => {
          const [repo, bucket] = [repoOf(id), buckets.find(one => one.key === key)]
          return repo && bucket ? amountIn(repo.days, bucket, metric) : 0
        }}
        says={value => translate(`act.${metric}.n`, { n: value, count: full(value) })}
        mark={short}
        end={id => {
          const repo = repoOf(id)
          return <b>{repo ? short(totalOf(repo, metric)) : ''}</b>
        }}
      />
    </Panel>
  )
}
export const Timeline = guarded({ id: 'when', icon: 'calendar', title: 'act.days', wide: true }, TimelineCard)
