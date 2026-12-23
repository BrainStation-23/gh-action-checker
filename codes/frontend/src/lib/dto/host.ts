import type { Counted } from '@/lib/dto/reports'
import type { HostSays, LogMark, RepoState, RunResult } from '@/lib/enums.generated'

/** What the code host says of a repo (codes/backend/app/modules/host/facts.py). */
export interface Run {
  result: RunResult
  seconds: number | null
  at: string
  name: string
  event: string
  id: number
  branch: string
  sha: string
  number: number
}
export interface Workflow {
  name: string
  runs: number
  passed: number
  failed: number
  seconds: number | null
}
export interface RepoNews {
  state: 'ready'
  at: string
  about: {
    stars: number
    forks: number
    branch: string
    kilobytes: number
    license: string | null
    created: string | null
    pushed: string | null
    topics: number
    described: boolean
  }
  runs: {
    total: number
    read: number
    results: [result: RunResult, count: number][]
    seconds: number | null
    days: [day: string, passed: number, failed: number, stopped: number, running: number][]
    events: Counted[]
    workflows: Workflow[]
    last: Run[]
  }
  pulls: { open: number; merged: number; closed: number; minutes: number | null; comments: number }
  issues: { open: number; closed: number; minutes: number | null; labelled: number }
}
export type NewsEntry = RepoNews | { state: Exclude<RepoState, 'ready'> }
export interface News {
  minutes: number
  most: number
  signed: boolean
  checker: NewsEntry
  learners: Record<string, NewsEntry>
}

/** What came back when a run was looked into (codes/backend/app/modules/host/runs.py). */
export interface Told {
  says: HostSays
  /** seconds until it makes sense to ask again */
  again: number
}
export interface NewestRuns extends Told {
  runs?: Run[]
}
export interface Job {
  id: number
  name: string
  result: RunResult
  at: string | null
  seconds: number | null
  machine: string
  steps: [name: string, result: RunResult, seconds: number | null][]
}
export interface JobNote {
  mark: LogMark
  text: string
  path: string
  line: number
}
export interface OneRun extends Told {
  run?: Run
  jobs?: Job[]
  notes?: Record<string, JobNote[]>
}
export interface JobLog extends Told {
  lines?: [second: number | null, mark: LogMark, text: string][]
  cut?: boolean
}
