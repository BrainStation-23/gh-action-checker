// Public GitHub answers, read by the visitor's browser: no token, nothing sent but the repo's name. Answers are kept
// for a while (site.yml), because GitHub allows 60 unsigned requests an hour. File contents do not count.
import type { LearnerLimits } from '@/lib/dto'

const API = 'https://api.github.com/repos/'
const RAW = 'https://raw.githubusercontent.com/'
export type Trouble = 'limit' | 'missing' | 'empty' | 'offline' | 'failed'
export class GithubError extends Error {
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

interface RawCommit {
  sha: string
  commit: { message: string; author: { name?: string; date?: string } | null }
  author: { login?: string } | null
  parents: unknown[]
  stats?: { additions?: number; deletions?: number }
  files?: { filename: string; previous_filename?: string; status: string; additions: number; deletions: number; patch?: string }[]
}
interface RawPull {
  number: number
  title: string
  state: 'open' | 'closed'
  merged_at: string | null
  draft: boolean
  user: { login: string } | null
  created_at: string
  head: { ref: string }
  base: { ref: string }
}

let left: { rest: number; of: number } | null = null
export const allowance = () => left

async function ask(url: string): Promise<Response> {
  const answer = await fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit' }).catch(() => {
    throw new GithubError('offline')
  })
  const rest = answer.headers.get('x-ratelimit-remaining')
  if (rest !== null) left = { rest: Number(rest), of: Number(answer.headers.get('x-ratelimit-limit')) }
  if (answer.status === 429 || (answer.status === 403 && rest === '0'))
    throw new GithubError('limit', Number(answer.headers.get('x-ratelimit-reset')) * 1000)
  if (answer.status === 404 || answer.status === 422) throw new GithubError('missing')
  if (answer.status === 409) throw new GithubError('empty')
  if (!answer.ok) throw new GithubError('failed')
  return answer
}

interface Entry {
  at: number
  data: unknown
}
const memory = new Map<string, Entry>()
function stored(key: string): Entry | null {
  const found = memory.get(key)
  if (found) return found
  try {
    return JSON.parse(sessionStorage.getItem(`gac-gh:${key}`) ?? 'null') as Entry | null
  } catch {
    return null
  }
}
function store(key: string, entry: Entry): void {
  memory.set(key, entry)
  try {
    sessionStorage.setItem(`gac-gh:${key}`, JSON.stringify(entry))
  } catch {
    /* full or private: memory is enough */
  }
}

const commitOf = (data: RawCommit): Commit => ({
  sha: data.sha,
  message: data.commit.message,
  parents: data.parents.length,
  name: data.commit.author?.name ?? '',
  login: data.author?.login ?? '',
  at: data.commit.author?.date ?? '',
})
const safe = encodeURIComponent
const pathOf = (path: string) => path.split('/').map(safe).join('/')
export const rawUrl = (repo: string, ref: string, path: string) => `${RAW}${repo}/${pathOf(ref)}/${pathOf(path)}`
export const pageUrl = (repo: string, kind: string, ref: string, path = '') =>
  `https://github.com/${repo}/${kind}/${pathOf(ref)}${path ? `/${pathOf(path)}` : ''}`

const waiting = new Map<string, Promise<unknown>>()
export function githubOf(repo: string, limits: LearnerLimits) {
  /* One answer, cut down by `keep` to what the page shows; two views asking at once share one request. */
  const get = <Raw, Kept>(path: string, keep: (data: Raw) => Kept): Promise<Kept> => {
    const key = `${repo}${path}`
    const entry = stored(key)
    if (entry && Date.now() - entry.at < limits.cacheMinutes * 60_000) return Promise.resolve(entry.data as Kept)
    const found = waiting.get(key)
    if (found) return found as Promise<Kept>
    const run = ask(API + key)
      .then(answer => answer.json() as Promise<Raw>)
      .then(data => {
        const kept = keep(data)
        store(key, { at: Date.now(), data: kept })
        return kept
      })
      .finally(() => {
        waiting.delete(key)
      })
    waiting.set(key, run)
    return run
  }
  return {
    repo: () =>
      get(
        '',
        (data: {
          description: string | null
          default_branch: string
          stargazers_count: number
          forks_count: number
          pushed_at: string
          license: { spdx_id?: string } | null
        }): Repo => ({
          about: data.description,
          main: data.default_branch,
          stars: data.stargazers_count,
          forks: data.forks_count,
          pushed: data.pushed_at,
          license: data.license?.spdx_id ?? '',
        }),
      ),
    languages: () => get('/languages', (data: Record<string, number>) => Object.entries(data)),
    branches: () =>
      get('/branches?per_page=100', (data: { name: string; commit: { sha: string } }[]): Branch[] =>
        data.map(one => ({ name: one.name, sha: one.commit.sha })),
      ),
    tree: (ref: string) =>
      get(
        `/git/trees/${safe(ref)}?recursive=1`,
        (data: { truncated: boolean; tree: { path: string; type: string; size?: number }[] }): Tree => ({
          cut: data.truncated,
          files: data.tree.map(one => [one.path, one.type === 'tree' ? -1 : one.type === 'commit' ? -2 : (one.size ?? 0)]),
        }),
      ),
    commits: (ref: string, page: number, path: string) =>
      get(
        `/commits?sha=${safe(ref)}&per_page=${limits.commitsPerPage}&page=${page}${path ? `&path=${safe(path)}` : ''}`,
        (data: RawCommit[]) => data.map(commitOf),
      ),
    commit: (sha: string) =>
      get(`/commits/${safe(sha)}`, (data: RawCommit): FullCommit => ({
        ...commitOf(data),
        added: data.stats?.additions ?? 0,
        removed: data.stats?.deletions ?? 0,
        files: (data.files ?? []).map(file => ({
          path: file.filename,
          from: file.previous_filename ?? '',
          status: file.status,
          added: file.additions,
          removed: file.deletions,
          patch: file.patch ?? '',
        })),
      })),
    compare: (base: string, head: string) =>
      get(`/compare/${safe(base)}...${safe(head)}?per_page=1`, (data: { ahead_by: number; behind_by: number }) => ({
        ahead: data.ahead_by,
        behind: data.behind_by,
      })),
    pulls: () =>
      get('/pulls?state=all&per_page=50', (data: RawPull[]): Pull[] =>
        data.map(one => ({
          number: one.number,
          title: one.title,
          state: one.merged_at ? 'merged' : one.state,
          draft: one.draft,
          by: one.user?.login ?? '',
          at: one.created_at,
          head: one.head.ref,
          base: one.base.ref,
        })),
      ),
    text: async (ref: string, path: string): Promise<string | null> => {
      const bytes = new Uint8Array(await (await ask(rawUrl(repo, ref, path))).arrayBuffer())
      return bytes.subarray(0, 8000).includes(0) ? null : new TextDecoder().decode(bytes)
    },
  }
}
export type Github = ReturnType<typeof githubOf>
