// One run while it goes on or after: its jobs on one scale of time, the steps of the job picked, what it complained about
// and what it printed.
import type { ReactNode } from 'react'
import { Waits } from '@/components/shapes/tabs'
import { RunShape } from '@/components/shapes/work'
import { Icon } from '@/components/ui/icon'
import { Refusal } from '@/components/ui/refusal'
import { Rolling } from '@/components/ui/rolling'
import { Safe } from '@/components/ui/safe'
import { BranchTag } from '@/components/ui/work-tags'
import { callout } from '@/lib/callout'
import type { Job, JobNote, OneRun } from '@/lib/dto'
import { RUN_HUE, RUN_ICON } from '@/lib/enums'
import { linkTo } from '@/lib/host'
import { useLength } from '@/lib/length'
import { measured } from '@/lib/measured'
import { Link } from '@/lib/router'
import { useEventName, useOneRun, type Live } from '@/lib/runs'
import { useWords } from '@/lib/words'
import { JobLogView } from '@/modules/runs/components/JobLog'
import { RunMark } from '@/modules/runs/components/RunRows'
import { LiveMark } from '@/modules/runs/components/LiveMark'

export interface RunViewProps {
  /** the repo's name on the server */
  id: string
  repo: string
  run: string
  job: string
  /** the list it was opened from; none where the trail leads there */
  back?: { href: string; text: string }
  hrefOf: (job: number) => string
  /** what the repo is about, beside the result */
  about?: ReactNode
  /** the work on a branch */
  branchHref?: (name: string) => string
  /** the page of a commit, of a file with its line; none for a repo this site does not show */
  commitHref?: (sha: string) => string
  fileHref?: (path: string, line: number) => string
}

const endOf = (job: Job, now: number) => (job.at ? Date.parse(job.at) + (job.seconds ?? (now - Date.parse(job.at)) / 1000) * 1000 : 0)

function Jobs({ jobs, chosen, hrefOf }: { jobs: readonly Job[]; chosen: Job | undefined; hrefOf: RunViewProps['hrefOf'] }) {
  const { translate, when } = useWords()
  const length = useLength()
  const now = Date.now()
  const starts = jobs.flatMap(job => (job.at ? [Date.parse(job.at)] : []))
  const from = Math.min(...starts)
  const span = Math.max(1, Math.max(...jobs.map(job => endOf(job, now))) - from)
  return (
    <ol className="jobs">
      {jobs.map(job => {
        const start = job.at ? Date.parse(job.at) : from
        return (
          <li key={job.id}>
            <Link
              href={hrefOf(job.id)}
              aria-current={job === chosen ? 'true' : undefined}
              data-testid={`run-job-${job.id}`}
              {...callout({
                title: job.name,
                value: length(job.seconds),
                note: `${translate(`gh.result.${job.result}`)}${job.at ? `, ${when(job.at)}` : ''}`,
                hue: RUN_HUE[job.result],
                icon: RUN_ICON[job.result],
              })}
            >
              <RunMark result={job.result} />
              <b>{job.name}</b>
              <span className="lane" aria-hidden="true">
                <i
                  data-point
                  data-moving={job.result === 'running' || undefined}
                  className={`${RUN_HUE[job.result]} pc-left pc-wide`}
                  {...measured({ left: ((start - from) / span) * 100, breadth: Math.max(1.2, ((endOf(job, now) - start) / span) * 100) })}
                />
              </span>
              <span className="took">
                <Rolling text={length(job.seconds)} />
              </span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

function Notes({ notes, fileHref }: { notes: readonly JobNote[]; fileHref: RunViewProps['fileHref'] }) {
  const { translate } = useWords()
  if (!notes.length) return null
  return (
    <section className="run-notes">
      <h3>
        <Icon name="info" />
        {translate('run.notes')}
      </h3>
      <ul>
        {notes.map((note, index) => {
          const place = `${note.path}${note.line ? `:${note.line}` : ''}`
          return (
            <li key={index} data-mark={note.mark}>
              <Icon name={note.mark === 'error' ? 's-fail' : 's-missing'} />
              <p>{note.text}</p>
              {note.path && (fileHref ? <Link href={fileHref(note.path, note.line)}>{place}</Link> : <code>{place}</code>)}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** An action pinned to a commit, with the commit cut to its first seven signs. */
const shortened = (name: string) => name.replace(/@([\da-f]{7})[\da-f]{33}\b/, '@$1')

function Steps({ job }: { job: Job }) {
  const { translate } = useWords()
  const length = useLength()
  const most = Math.max(1, ...job.steps.map(([, , seconds]) => seconds ?? 0))
  return (
    <ol className="steps">
      {job.steps.map(([name, result, seconds], index) => (
        <li key={index} data-result={result}>
          <Icon name={RUN_ICON[result]} />
          <span>{shortened(name)}</span>
          <i className={`thin ${RUN_HUE[result]}`} aria-hidden="true" {...measured({ v: (seconds ?? 0) / most })} />
          <small>{result === 'stopped' ? translate('run.skipped') : length(seconds)}</small>
        </li>
      ))}
    </ol>
  )
}

function Head({ live, data, props }: { live: Live<OneRun>; data: OneRun; props: RunViewProps }) {
  const { translate, digits, when, site } = useWords()
  const [length, eventName] = [useLength(), useEventName()]
  const { run } = data
  if (!run) return null
  const branchHref = props.branchHref?.(run.branch)
  const facts: [icon: string, label: string, value: ReactNode][] = [
    [
      'branch',
      translate('run.branch'),
      <BranchTag key="branch" name={run.branch} title={translate('run.branch')} href={branchHref} testid="run-branch" />,
    ],
    [
      'commit',
      translate('run.commit'),
      props.commitHref ? <Link href={props.commitHref(run.sha)}>{run.sha.slice(0, 7)}</Link> : run.sha.slice(0, 7),
    ],
    ['play', translate('run.cause'), eventName(run.event)],
    ['calendar', translate('run.start'), when(run.at)],
    ['timer', translate('run.took'), run.result === 'running' ? translate('gh.result.running') : length(run.seconds)],
  ]
  return (
    <header className="run-head stage">
      <RunMark result={run.result} large />
      <div>
        <h2>
          {run.name} <span>#{digits(run.number)}</span>
        </h2>
        <p>
          <span>{translate(`gh.result.${run.result}`)}</span>
          {props.about}
        </p>
      </div>
      <div className="right">
        <LiveMark moving={live.moving} seconds={data.again} onAgain={live.again} />
        <a className="btn plain" href={linkTo(site.host, 'run', props.repo, run.id)} target="_blank" rel="noopener noreferrer">
          <Icon name={site.host.icon} />
          <span>{translate('gh.open')}</span>
        </a>
      </div>
      <dl>
        {facts.map(([icon, label, value]) => (
          <div key={icon}>
            <dt>
              <Icon name={icon} />
              {label}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </header>
  )
}

/** The run with its jobs, or what the code host said instead. An answer that did not come is thrown to the card outside. */
function Shown(props: RunViewProps) {
  const { id, repo, run, job, hrefOf, fileHref } = props
  const { translate, span, site } = useWords()
  const live = useOneRun(id, run)
  const { data } = live
  const page = linkTo(site.host, 'run', repo, run)
  if (!data && live.error) throw live.error
  if (!data)
    return (
      <Waits says={translate('gh.loading')} className="run-view">
        <RunShape />
      </Waits>
    )
  const says = data.says === 'ready' ? 'missing' : data.says
  if (!data.run)
    return (
      <section className="panel troubled">
        <Refusal
          says={says}
          title={translate(`run.lost.${says}`)}
          why={translate(`run.lost.${says}.text`, { wait: span(data.again) })}
          page={page}
          busy={live.asking}
          testid="run-again"
          onAgain={live.again}
        />
      </section>
    )
  const jobs = data.jobs ?? []
  const chosen =
    jobs.find(one => String(one.id) === job) ??
    jobs.find(one => one.result === 'failed') ??
    jobs.find(one => one.result === 'running') ??
    jobs[0]
  return (
    <>
      <Safe id="run-head" icon="play" title={translate('run.this')} look="line">
        <Head live={live} data={data} props={props} />
      </Safe>
      {chosen && (
        <div className="run-grid">
          <Safe id="run-jobs" icon="layers" title={translate('run.jobs')}>
            <section className="panel" aria-label={translate('run.jobs')}>
              <h3>
                <Icon name="layers" />
                <Rolling text={translate('run.jobs.n', { n: jobs.length })} />
              </h3>
              <Jobs jobs={jobs} chosen={chosen} hrefOf={hrefOf} />
            </section>
          </Safe>
          <Safe key={chosen.id} id="run-steps" icon="list" title={chosen.name}>
            <section className="panel">
              <h3>
                <Icon name="list" />
                {chosen.name}
                {chosen.machine && <small className="chip">{chosen.machine}</small>}
              </h3>
              <Steps job={chosen} />
              <Notes notes={data.notes?.[String(chosen.id)] ?? []} fileHref={fileHref} />
            </section>
          </Safe>
          <Safe id="run-log" icon="terminal" title={translate('log.title')} wide>
            <section className="panel wide">
              <h3>
                <Icon name="terminal" />
                {translate('log.title')}
              </h3>
              <JobLogView id={id} job={chosen.id} moving={chosen.result === 'running'} page={page} />
            </section>
          </Safe>
        </div>
      )}
    </>
  )
}

export function RunView(props: RunViewProps) {
  const { back } = props
  const { translate } = useWords()
  return (
    <div className="run-view">
      {back && (
        <Link className="btn plain" href={back.href} data-testid="run-back">
          <Icon name="prev" />
          <span>{back.text}</span>
        </Link>
      )}
      <Safe id="run" icon="play" title={translate('run.this')}>
        <Shown {...props} />
      </Safe>
    </div>
  )
}
