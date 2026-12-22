// The whole module's git history: when it was made, what it is made of, and which AI tools it shows.
import '@/styles/activity.css'
import { use } from 'react'
import { Fact } from '@/components/charts/Fact'
import { Empty } from '@/components/ui/feedback'
import { Segments } from '@/components/ui/segments'
import { ask } from '@/lib/api'
import type { Module } from '@/lib/dto'
import { useTitle } from '@/lib/dom'
import { go, useRoute, withQuery } from '@/lib/router'
import { useWords } from '@/lib/words'
import { AiMatrix } from '@/modules/activity/components/AiMatrix'
import { CommitKinds, Hours, Languages, Lines } from '@/modules/activity/components/Panels'
import { Repos } from '@/modules/activity/components/Repos'
import { Timeline } from '@/modules/activity/components/Timeline'
import { Waiting } from '@/modules/activity/components/Waiting'
import { activeDays, languagesOf, rowsOf, sumOf, type Row } from '@/modules/activity/lib/activity'

function Facts({ rows }: { rows: readonly Row[] }) {
  const { t, full, short } = useWords()
  const repos = rows.map(row => row.repo)
  const total = (pick: (repo: Row['repo']) => number) => sumOf(repos, pick)
  const [commits, signed] = [total(repo => repo.commits), total(repo => repo.signed)]
  const people = total(repo => repo.peopleCount)
  const languages = languagesOf(repos)
  return (
    <ul className="facts">
      <Fact icon="commit" hue="var(--tile-sky)" label={t('act.commits')} value={full(commits)} note={t('act.people.n', { n: people })} />
      <Fact icon="calendar" hue="var(--tile-violet)" label={t('act.active')} value={full(activeDays(repos))} note={t('act.active.text')} />
      <Fact
        icon="plusminus"
        hue="var(--green)"
        label={t('act.added')}
        value={short(total(repo => repo.added))}
        note={t('act.removed.n', { count: short(total(repo => repo.removed)) })}
      />
      <Fact
        icon="file"
        hue="var(--tile-peach)"
        label={t('act.filecount')}
        value={full(total(repo => repo.files))}
        note={t('act.languages.n', { n: languages.length })}
      />
      <Fact
        icon="branch"
        hue="var(--tile-pink)"
        label={t('act.branches')}
        value={full(total(repo => repo.branches))}
        note={t('act.merges.n', { n: total(repo => repo.merges) })}
      />
      <Fact
        icon="spark"
        hue="var(--accent)"
        label={t('act.signed')}
        value={full(signed)}
        note={t('act.of.commits', { n: commits })}
        share={commits ? signed / commits : 0}
      />
    </ul>
  )
}

function Lead({ module, rows }: { module: Module; rows: readonly Row[] }) {
  const { t, full } = useWords()
  const commits = sumOf(rows, row => row.repo.commits)
  const helped = rows.filter(row => row.repo.tools.length).length
  return (
    <section className="stage lead">
      <header>
        <h1>{t('act.lead', { commits: full(commits), n: rows.length })}</h1>
        <p>{t('act.lead.ai', { n: helped, all: rows.length, module: module.title })}</p>
      </header>
      <Facts rows={rows} />
    </section>
  )
}

function Counted() {
  const { t, lang } = useWords()
  const { modules } = use(ask('results', lang))
  const activity = use(ask('activity', lang))
  const { query } = useRoute()
  const module = modules.find(one => one.key === query.get('module')) ?? modules.find(one => one.active) ?? modules[0]
  if (!module)
    return (
      <main className="wrap" id="page">
        <Empty icon="pulse" title={t('empty.module')} />
      </main>
    )
  const rows = rowsOf(activity, module.learners)
  const repos = rows.map(row => row.repo)
  return (
    <main className="wrap activity" id="page">
      <Segments
        label={t('modules')}
        testid="activity-module"
        value={module.key}
        onPick={key => go(withQuery('/activity', query, { module: key }))}
        options={modules.map(one => ({ value: one.key, label: one.title }))}
      />
      <Waiting activity={activity} learners={module.learners} />
      {rows.length > 0 && (
        <>
          <Lead module={module} rows={rows} />
          <div className="act-grid">
            <Timeline rows={rows} />
            <AiMatrix activity={activity} rows={rows} />
            <Repos rows={rows} />
            <Languages repos={repos} />
            <CommitKinds repos={repos} />
            <Hours repos={repos} />
            <Lines repos={repos} />
          </div>
          <p className="note">{t('act.source', { n: activity.minutes })}</p>
        </>
      )}
    </main>
  )
}

export default function Activity() {
  const { t, site } = useWords()
  useTitle(`${t('nav.pulse')} · ${t('app')}`)
  if (site.activity) return <Counted />
  return (
    <main className="wrap" id="page">
      <Empty icon="pulse" title={t('act.off')} />
    </main>
  )
}
