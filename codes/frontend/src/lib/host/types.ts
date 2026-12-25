// What the pages may ask of a code host, in one shape for every host.
export type Trouble = 'limit' | 'missing' | 'empty' | 'offline' | 'failed'
export class HostError extends Error {
  readonly kind: Trouble
  readonly resetAt: number
  constructor(kind: Trouble, resetAt = 0) {
    super(kind)
    this.kind = kind
    this.resetAt = resetAt
  }
}

export interface Commit {
  sha: string
  message: string
  parents: number
  name: string
  login: string
  at: string
}
export interface Change {
  path: string
  from: string
  status: string
  added: number
  removed: number
  patch: string
}
export interface FullCommit extends Commit {
  added: number
  removed: number
  files: Change[]
}
export interface Branch {
  name: string
  sha: string
  /** commits it has and lacks against the main branch, when the answer says so */
  ahead?: number
  behind?: number
  at?: string
  by?: string
}
export interface Tag {
  name: string
  sha: string
  at: string
}
export interface GraphCommit {
  sha: string
  parents: string[]
  name: string
  at: string
  title: string
  refs: string[]
}
export interface Graph {
  commits: GraphCommit[]
  cut: boolean
}
/** Who last changed each line: runs of lines, and the commits they name; `at` in seconds since 1970. */
export interface Blame {
  runs: [sha: string, from: number, count: number][]
  commits: Record<string, { name: string; at: number; title: string }>
}
export interface CodeFound {
  lines: [path: string, line: number, text: string][]
  cut: boolean
}
export type Latest = Partial<Record<string, { sha: string; name: string; at: string; title: string }>>
/** A line the check found something in. `past`: in that commit, and maybe in no file any more. */
export interface NamedPlace {
  path: string
  line: number
  rule: string
  past: boolean
}
export interface Origin {
  sha: string
  name: string
  at: string
  title: string
  places: NamedPlace[]
}
/** The commits that last wrote the lines the check named; `lost` of them could not be followed. */
export interface Origins {
  commits: Origin[]
  named: number
  lost: number
}
/** What only the server's own copy of a repo can answer. */
export interface DeepLook {
  tags: () => Promise<Tag[]>
  /** The last commit of each entry in a folder, by the name of the entry. */
  latest: (ref: string, path: string) => Promise<Latest>
  graph: () => Promise<Graph>
  blame: (ref: string, path: string) => Promise<Blame>
  search: (ref: string, find: string) => Promise<CodeFound>
  origins: () => Promise<Origins>
}
export interface Repo {
  about: string | null
  main: string
  stars: number
  forks: number
  pushed: string
  license: string
}
export interface Pull {
  number: number
  title: string
  state: 'open' | 'merged' | 'closed'
  draft: boolean
  by: string
  at: string
  head: string
  base: string
}
/** Size -1 is a folder, -2 a submodule. */
export interface Tree {
  cut: boolean
  files: [path: string, size: number][]
}

export interface CodeHost {
  main: () => Promise<string>
  deep: DeepLook | null
  repo: () => Promise<Repo>
  languages: () => Promise<[name: string, amount: number][]>
  branches: () => Promise<Branch[]>
  tree: (ref: string) => Promise<Tree>
  commits: (ref: string, page: number, path: string) => Promise<Commit[]>
  commit: (sha: string) => Promise<FullCommit>
  compare: (base: string, head: string) => Promise<{ ahead: number; behind: number }>
  pulls: () => Promise<Pull[]>
  /** A file's text, or null when it is not text. */
  text: (ref: string, path: string) => Promise<string | null>
  /** Where a file is read as it is, for a picture. */
  raw: (ref: string, path: string) => string
}
