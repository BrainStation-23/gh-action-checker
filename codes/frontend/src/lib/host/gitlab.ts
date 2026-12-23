// GitLab's REST API, version 4: gitlab.com and a GitLab of your own.
import type { HostLook, LearnerLimits } from '@/lib/dto'
import { keeper, readText, word } from '@/lib/host/ask'
import type { Change, CodeHost, Commit, Pull } from '@/lib/host/types'

interface RawCommit {
  id: string
  message: string
  author_name: string
  authored_date: string
  parent_ids: string[]
  stats?: { additions: number; deletions: number }
}
interface RawDiff {
  diff: string
  new_path: string
  old_path: string
  new_file: boolean
  renamed_file: boolean
  deleted_file: boolean
}
interface RawPull {
  iid: number
  title: string
  state: 'opened' | 'closed' | 'locked' | 'merged'
  draft: boolean
  author: { username: string } | null
  created_at: string
  source_branch: string
  target_branch: string
}
interface RawFile {
  path: string
  type: 'blob' | 'tree' | 'commit'
}

const PAGE = 100
/* A larger repo shows what these hold and says that it was cut. */
const TREE_PAGES = 5
const SIZE = { blob: 0, tree: -1, commit: -2 } as const
const STATE = { opened: 'open', locked: 'open', closed: 'closed', merged: 'merged' } as const

const commitOf = (data: RawCommit): Commit => ({
  sha: data.id,
  message: data.message,
  parents: data.parent_ids.length,
  name: data.author_name,
  login: '',
  at: data.authored_date,
})
function statusOf(file: RawDiff): string {
  if (file.new_file) return 'added'
  if (file.deleted_file) return 'removed'
  return file.renamed_file ? 'renamed' : 'modified'
}
const linesOf = (diff: string, sign: string) => diff.split('\n').filter(line => line.startsWith(sign)).length
const changeOf = (file: RawDiff): Change => ({
  path: file.new_path,
  from: file.renamed_file ? file.old_path : '',
  status: statusOf(file),
  added: linesOf(file.diff, '+'),
  removed: linesOf(file.diff, '-'),
  patch: file.diff,
})
const pullOf = (one: RawPull): Pull => ({
  number: one.iid,
  title: one.title,
  state: STATE[one.state],
  draft: one.draft,
  by: one.author?.username ?? '',
  at: one.created_at,
  head: one.source_branch,
  base: one.target_branch,
})

export function gitlab(host: HostLook, repo: string, limits: LearnerLimits): CodeHost {
  const address = `${host.api}/projects/${word(repo)}`
  const get = keeper(address, limits.cacheMinutes)
  const raw = (ref: string, path: string) => `${address}/repository/files/${word(path)}/raw?ref=${word(ref)}`
  const files = async (ref: string, page = 1): Promise<RawFile[]> => {
    const found = await get(`/repository/tree?recursive=true&per_page=${PAGE}&page=${page}&ref=${word(ref)}`, (data: RawFile[]) =>
      data.map(({ path, type }) => ({ path, type })),
    )
    return found.length < PAGE || page === TREE_PAGES ? found : [...found, ...(await files(ref, page + 1))]
  }
  const between = (from: string, to: string) =>
    get(`/repository/compare?from=${word(from)}&to=${word(to)}`, (data: { commits: unknown[] }) => data.commits.length)
  const repoOf = () =>
    get(
      '?license=true',
      (data: {
        description: string | null
        default_branch: string
        star_count: number
        forks_count: number
        last_activity_at: string
        license?: { key: string } | null
      }) => ({
        about: data.description,
        main: data.default_branch,
        stars: data.star_count,
        forks: data.forks_count,
        pushed: data.last_activity_at,
        license: data.license?.key.toUpperCase() ?? '',
      }),
    )
  return {
    repo: repoOf,
    main: () => repoOf().then(one => one.main),
    deep: null,
    languages: () => get('/languages', (data: Record<string, number>) => Object.entries(data)),
    branches: () =>
      get(`/repository/branches?per_page=${PAGE}`, (data: { name: string; commit: { id: string } }[]) =>
        data.map(one => ({ name: one.name, sha: one.commit.id })),
      ),
    tree: async ref => {
      const found = await files(ref)
      return { cut: found.length >= PAGE * TREE_PAGES, files: found.map(one => [one.path, SIZE[one.type]]) }
    },
    commits: (ref, page, path) =>
      get(
        `/repository/commits?ref_name=${word(ref)}&per_page=${limits.commitsPerPage}&page=${page}${path ? `&path=${word(path)}` : ''}`,
        (data: RawCommit[]) => data.map(commitOf),
      ),
    commit: async sha => {
      const [one, changed] = await Promise.all([
        get(`/repository/commits/${word(sha)}`, (data: RawCommit) => ({
          ...commitOf(data),
          added: data.stats?.additions ?? 0,
          removed: data.stats?.deletions ?? 0,
        })),
        get(`/repository/commits/${word(sha)}/diff?per_page=${PAGE}`, (data: RawDiff[]) => data.map(changeOf)),
      ])
      return { ...one, files: changed }
    },
    compare: async (base, head) => {
      const [ahead, behind] = await Promise.all([between(base, head), between(head, base)])
      return { ahead, behind }
    },
    pulls: () => get('/merge_requests?state=all&scope=all&per_page=50', (data: RawPull[]) => data.map(pullOf)),
    text: (ref, path) => readText(raw(ref, path)),
    raw,
  }
}
