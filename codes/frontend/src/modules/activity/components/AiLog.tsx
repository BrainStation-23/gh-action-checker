// What the repos write down about working with AI: the talk between a person and the AI in their logs, and the documents
// a method made.
import { DotMeter } from '@/components/charts/DotMeter'
import { Gauge } from '@/components/charts/Gauge'
import { Panel } from '@/components/charts/panel'
import { Legend } from '@/components/charts/StackBar'
import { StackColumns } from '@/components/charts/StackColumns'
import type { Amount } from '@/components/charts/types'
import { Avatar } from '@/components/ui/avatar'
import { callout } from '@/lib/callout'
import { nameParts } from '@/lib/results'
import { useWords } from '@/lib/words'
import { useBucketText, useShare } from '@/modules/activity/components/Panels'
import { sumOf, type Row } from '@/modules/activity/lib/activity'
import { kindsOf, NOTES, TALK, talkBuckets } from '@/modules/activity/lib/ai'

const totalOf = (parts: readonly Amount[]) => sumOf(parts, part => part.value)

/** What each repo's log holds, kind by kind: one row a repo, every number written out. */
function TalkGrid({ rows }: { rows: readonly Row[] }) {
  const { t, full } = useWords()
  const name = (kind: string) => t(`ai.event.${kind}`)
  const parts = rows.map(({ repo: { log } }) => kindsOf([log.kinds], TALK, name))
  const most = Math.max(1, ...parts.flat().map(part => part.value))
  return (
    <div className="scroll">
      <table className="talk">
        <thead>
          <tr>
            <td className="stays" />
            {TALK.map(kind => (
              <th key={kind} scope="col">
                {name(kind)}
              </th>
            ))}
            <th scope="col">{t('ai.talk.rest')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ learner, repo: { log } }, at) => (
            <tr key={learner.id}>
              <th scope="row" className="stays">
                <span>
                  <Avatar name={learner.name} repo={learner.repo} size="sm" />
                  <b>{nameParts(learner.name).name}</b>
                </span>
              </th>
              {parts[at]?.map(part => (
                <td key={part.key} data-none={!part.value || undefined} style={{ '--b': part.hue, '--v': part.value / most }}>
                  <i>{full(part.value)}</i>
                </td>
              ))}
              <td>{full(totalOf(kindsOf([log.kinds], NOTES, name)))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Talk({ rows }: { rows: readonly Row[] }) {
  const { t, full, digits, date } = useWords()
  const text = useBucketText()
  const logs = rows.map(row => row.repo.log)
  const entries = sumOf(logs, log => log.entries)
  if (!entries) return null
  const name = (kind: string) => t(`ai.event.${kind}`)
  const kinds = logs.map(log => log.kinds)
  const talk = kindsOf(kinds, TALK, name)
  const notes = kindsOf(kinds, NOTES, name).filter(part => part.value > 0)
  const columns = talkBuckets(logs).map(({ bucket, kinds: counts }) => {
    const parts = kindsOf(counts, TALK, name)
    const total = totalOf(parts)
    return {
      key: bucket.key,
      label: date(bucket.from, 'short'),
      total: digits(total),
      parts,
      says: `${text(bucket)}: ${parts.map(part => `${part.label} ${full(part.value)}`).join(', ')}`,
      card: {
        title: text(bucket),
        value: full(total),
        rows: parts.map(part => ({ label: part.label, value: full(part.value), hue: part.hue })),
      },
    }
  })
  return (
    <Panel hint="talk" icon="chat" title={t('ai.talk')} note={t('ai.talk.text')}>
      <p className="chart-says">
        {columns.length ? t('ai.talk.says', { n: totalOf(talk), all: full(entries) }) : t('ai.talk.none', { n: full(entries) })}
      </p>
      {columns.length > 0 && (
        <>
          <StackColumns columns={columns} label={t('ai.talk')} />
          <Legend parts={talk.map(part => ({ ...part, label: `${part.label} ${full(part.value)}` }))} />
        </>
      )}
      {rows.length > 1 && <TalkGrid rows={rows} />}
      {rows.length === 1 && notes.length > 0 && (
        <ul className="ways notes" aria-label={t('ai.talk.rest')}>
          {notes.map(part => (
            <li key={part.key} className="way">
              <span>{part.label}</span>
              <b>{full(part.value)}</b>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export function Papers({ rows }: { rows: readonly Row[] }) {
  const { t, full } = useWords()
  const share = useShare()
  const [papers, lines] = [sumOf(rows, row => row.repo.papers.lines), sumOf(rows, row => row.repo.papers.all)]
  if (!papers) return null
  const of = (part: number, all: number) => t('act.papers.n', { part: full(part), all: full(all) })
  return (
    <Panel hint="papers" icon="papers" title={t('act.papers')} note={t('act.papers.text')}>
      <Gauge
        share={papers / lines}
        figure={share(papers / lines)}
        note={of(papers, lines)}
        hue="var(--chart-2)"
        card={{ title: t('act.papers'), value: share(papers / lines), note: of(papers, lines) }}
      />
      {rows.length > 1 && (
        <ul className="meters">
          {rows.map(({ learner, repo }) => {
            const part = repo.papers.all ? repo.papers.lines / repo.papers.all : 0
            const { name } = nameParts(learner.name)
            return (
              <li
                key={learner.id}
                {...callout({ title: name, value: share(part), note: of(repo.papers.lines, repo.papers.all), hue: 'var(--chart-2)' })}
              >
                <Avatar name={learner.name} repo={learner.repo} size="sm" />
                <span>{name}</span>
                <DotMeter share={part} hue="var(--chart-2)" />
                <b>{share(part)}</b>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
