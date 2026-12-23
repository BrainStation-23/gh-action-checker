// The server's own copy of a repo (codes/backend/app/modules/activity/browse.py), in the shape every code host answers in:
// no hourly limit, and it can say who wrote a line. What the copy does not have is asked of the host.
import type { LearnerLimits } from '@/lib/dto'
import type { RepoPart } from '@/lib/enums.generated'
import { keeper, word } from '@/lib/host/ask'
import {
  HostError,
  type Blame,
  type Branch,
  type CodeFound,
  type CodeHost,
  type Commit,
  type FullCommit,
  type Graph,
  type Latest,
  type Tag,
  type Tree,
} from '@/lib/host/types'

const KEPT_MINUTES = 2
interface Refs {
  main: string
  branches: Branch[]
  tags: Tag[]
}

export function ownCopy(id: string, outer: CodeHost, limits: LearnerLimits): CodeHost {
  const base = `/api/repos/${word(id)}`
  const get = keeper(base, KEPT_MINUTES)
  const read = <Raw, Kept>(part: RepoPart, asked: Record<string, string>, keep: (data: Raw) => Kept) =>
    get<Raw, Kept>(`/${part}?${new URLSearchParams(asked).toString()}`, keep)
  const refs = () => read('refs', {}, (data: Refs) => data)
  /* A repo the server has not read yet, or a branch that is newer than its copy. */
  const orOuter = <Kept>(own: Promise<Kept>, other: () => Promise<Kept>): Promise<Kept> =>
    own.catch((error: unknown) => {
      if (error instanceof HostError && error.kind === 'missing') return other()
      throw error
    })
  return {
    repo: outer.repo,
    languages: outer.languages,
    pulls: outer.pulls,
    main: () =>
      orOuter(
        refs().then(one => one.main),
        outer.main,
      ),
    branches: () =>
      orOuter(
        refs().then(one => one.branches),
        outer.branches,
      ),
    tree: ref =>
      orOuter(
        read('tree', { ref }, (data: Tree) => data),
        () => outer.tree(ref),
      ),
    commits: (ref, page, path) =>
      orOuter(
        read(
          'commits',
          { ref, path, page: String(page), per: String(limits.commitsPerPage) },
          (data: { commits: Commit[] }) => data.commits,
        ),
        () => outer.commits(ref, page, path),
      ),
    commit: sha =>
      orOuter(
        read('commit', { ref: sha }, (data: FullCommit) => data),
        () => outer.commit(sha),
      ),
    compare: (from, ref) =>
      orOuter(
        read('compare', { base: from, ref }, (data: { ahead: number; behind: number }) => data),
        () => outer.compare(from, ref),
      ),
    text: (ref, path) =>
      orOuter(
        read('text', { ref, path }, (data: { text: string | null }) => data.text),
        () => outer.text(ref, path),
      ),
    raw: (ref, path) => `${base}/raw?${new URLSearchParams({ ref, path }).toString()}`,
    deep: {
      tags: () => refs().then(one => one.tags),
      latest: (ref, path) => read('latest', { ref, path }, (data: { entries: Latest }) => data.entries),
      graph: () => read('graph', {}, (data: Graph) => data),
      blame: (ref, path) => read('blame', { ref, path }, (data: Blame) => data),
      search: (ref, find) => read('search', { ref, q: find }, (data: CodeFound) => data),
    },
  }
}
