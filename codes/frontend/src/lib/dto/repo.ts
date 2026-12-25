import type { RepoActivity } from '@/lib/dto/activity'
import type { RepoPart } from '@/lib/enums.generated'
import type { Blame, Branch, CodeFound, Commit, FullCommit, Graph, Latest, Origins, Tag, Tree } from '@/lib/host/types'

/** What each part of a repo answers (codes/backend/app/modules/activity/browse.py). */
export interface RepoAnswers extends Record<RepoPart, unknown> {
  refs: { main: string; branches: Branch[]; tags: Tag[] }
  tree: Tree
  latest: { entries: Latest }
  text: { text: string | null; cut: boolean; bytes: number }
  commits: { commits: Commit[] }
  commit: FullCommit
  compare: { ahead: number; behind: number }
  graph: Graph
  blame: Blame
  search: CodeFound
  origins: Origins
  /** the counts of any branch, made when they are asked for */
  work: RepoActivity
}
