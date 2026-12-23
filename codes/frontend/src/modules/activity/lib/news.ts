// The questions the panels of the code host ask of /api/host.
import type { Learner, News, NewsEntry, RepoNews } from '@/lib/dto'
import type { RunResult } from '@/lib/enums.generated'

export const isTold = (entry: NewsEntry | undefined): entry is RepoNews => entry?.state === 'ready'

export interface Told {
  learner: Learner
  news: RepoNews
}
export function toldOf(news: News, learners: readonly Learner[]): Told[] {
  return learners.flatMap(learner => {
    const entry = news.learners[learner.id]
    return isTold(entry) ? [{ learner, news: entry }] : []
  })
}
export const countOf = (runs: RepoNews['runs'], wanted: RunResult): number => runs.results.find(([result]) => result === wanted)?.[1] ?? 0

/** What a repo can have on its host, with its icon, in the order the rings are drawn. */
export const BASICS: readonly (readonly [key: string, icon: string, has: (news: RepoNews) => boolean])[] = [
  ['pulls', 'pull', ({ pulls }) => pulls.open + pulls.merged + pulls.closed > 0],
  ['actions', 'play', ({ runs }) => runs.total > 0],
  ['described', 'txt', ({ about }) => about.described],
  ['license', 'paper', ({ about }) => about.license !== null],
  ['issues', 'issue', ({ issues }) => issues.open + issues.closed > 0],
]
