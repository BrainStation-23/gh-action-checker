import type { HostKind, HostLink, TechKind, Tone, TrainerDoor, Veil } from '@/lib/enums.generated'

export interface Term {
  /** for a word a page explains by its key: a technology, a tool, an idea */
  key?: string
  term: string
  aliases?: string[]
  kind: string
  what: string
  icon?: string
  /** explained only where a page asks for it, never picked out of running text */
  quiet?: boolean
}
/** How a thing of the code is called and drawn. */
export interface Look {
  name: string
  icon: string
}
export interface TechEntry extends Look {
  /** the name in the other language, for whoever types that */
  also: string
  kind: TechKind
  /** says little of a repo, so it comes after the others */
  late?: boolean
  /** the plainer one it stands on */
  over?: string
}
export interface Flow {
  stages: string[][]
  optional: string[]
  /** the job of its own stage that a job waits for */
  after: Record<string, string>
  icons: Record<string, string>
  checks: Record<string, string[]>
}
export interface LearnerLimits {
  cacheMinutes: number
  commitsPerPage: number
  compareBranches: number
  maxFileKb: number
  maxFound: number
  openDiffLines: number
}
/** The code host in force, as hosts.yml describes it. */
export interface HostLook {
  key: string
  name: string
  runs: string
  speaks: HostKind
  icon: string
  runsIcon: string
  web: string
  api: string
  raw: string
  avatar: string
  links: Record<HostLink, string>
}
/** A file of the repo that is broken now: its path, or its folder when it is called after a learner, and what is wrong. */
export interface FileFault {
  path: string
  why: string
}
export interface Site {
  version: string
  repo: string
  updated: string
  run: string
  /** when the check starts by itself: five cron fields in UTC, empty when it never does */
  schedule: string
  learners: number
  activity: boolean
  /** the code host is asked for runs, pull requests and issues */
  news: boolean
  /** why marks changed can be told */
  past: boolean
  host: HostLook
  /** the server can be told to look at the repos again now */
  refresh: boolean
  /** the page that lists the API */
  api: boolean
  /** `auto`: a new visitor's page looks by itself */
  asking: { auto: boolean; checkSeconds: number; choices: number[]; seconds: number; retries: number; waitMs: number }
  terms: Term[]
  icons: {
    items: Record<string, string>
    categories: Record<string, string>
    kinds: Record<TechKind, string> & Record<string, string>
    parts: [word: string, icon: string][]
    modules: Record<string, string>
    projects: string[]
    /** what started a run */
    events: Record<string, string>
    /** the bands of the marks, by their colour */
    bands: Partial<Record<Tone, string>>
  }
  /** the colours of a module's projects, in their order */
  hues: string[]
  /** the checks of a result: those that open, and those told in one place */
  report: { folds: string[]; beside: string[] }
  /** the technologies the repos are built with */
  tech: Record<string, TechEntry>
  /** the languages of the code, by the name the counts and the code host give them */
  languages: Record<string, Look>
  spread: number[]
  flow: Flow
  learner: LearnerLimits
  /** the checks whose parts are the instructions a repo was asked to follow */
  instructions: string[]
  footer: string[]
  faults: FileFault[]
  /** the words that tell who a person is: parts of names, accounts and repos, in small letters */
  people: string[]
  /** what a reader who has not chosen yet does not see */
  hidden: Veil[]
  /** whether the trainer's part is open here, asks for a key, or is off */
  trainer: TrainerDoor
}
