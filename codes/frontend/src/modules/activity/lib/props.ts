// What the parts of a learner's activity are given.
import type { Activity, RepoActivity } from '@/lib/dto'

/** The address of this page with some of its choices changed. */
export type Href = (changes: Record<string, string>) => string
export interface ReposProps {
  repos: readonly RepoActivity[]
}
export interface RepoProps {
  repo: RepoActivity
  href: Href
}
export interface WorkProps extends RepoProps {
  activity: Activity
}
