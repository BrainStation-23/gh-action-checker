// GitHub's REST API, and that of a GitHub Enterprise. Reading a file does not count towards its hourly limit.
import type { HostLook, LearnerLimits } from '@/lib/dto'
import { keeper, pathOf, readText, word } from '@/lib/host/ask'
import type { Branch, CodeHost, Commit, FullCommit, Pull, Repo, Tree } from '@/lib/host/types'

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

const commitOf = (data: RawCommit): Commit => ({
  sha: data.sha,
  message: data.commit.message,
  parents: data.parents.length,
  name: data.commit.author?.name ?? '',
  login: data.author?.login ?? '',
  at: data.commit.author?.date ?? '',
})

export function github(host: HostLook, repo: string, limits: LearnerLimits): CodeHost {
  const get = keeper(`${host.api}/repos/${repo}`, limits.cacheMinutes)
  const raw = (ref: string, path: string) => `${host.raw}/${repo}/${pathOf(ref)}/${pathOf(path)}`
  const repoOf = () =>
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
    )
  return {
    repo: repoOf,
    main: () => repoOf().then(one => one.main),
    deep: null,
    languages: () => get('/languages', (data: Record<string, number>) => Object.entries(data)),
    branches: () =>
      get('/branches?per_page=100', (data: { name: string; commit: { sha: string } }[]): Branch[] =>
        data.map(one => ({ name: one.name, sha: one.commit.sha })),
      ),
    tree: (ref: string) =>
      get(
        `/git/trees/${word(ref)}?recursive=1`,
        (data: { truncated: boolean; tree: { path: string; type: string; size?: number }[] }): Tree => ({
          cut: data.truncated,
          files: data.tree.map(one => [one.path, one.type === 'tree' ? -1 : one.type === 'commit' ? -2 : (one.size ?? 0)]),
        }),
      ),
    commits: (ref: string, page: number, path: string) =>
      get(
        `/commits?sha=${word(ref)}&per_page=${limits.commitsPerPage}&page=${page}${path ? `&path=${word(path)}` : ''}`,
        (data: RawCommit[]) => data.map(commitOf),
      ),
    commit: (sha: string) =>
      get(`/commits/${word(sha)}`, (data: RawCommit): FullCommit => ({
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
      get(`/compare/${word(base)}...${word(head)}?per_page=1`, (data: { ahead_by: number; behind_by: number }) => ({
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
    text: (ref: string, path: string) => readText(raw(ref, path)),
    raw,
  }
}
