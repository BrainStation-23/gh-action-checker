// The small figures the first page shows of each part of the site.
import type { Item, Learner, Module, News, Run } from '@/lib/dto'
import { lostOf, markOf } from '@/lib/results'
import { sumOf } from '@/modules/activity/lib/activity'

/** With fewer learners than this an average gives away the marks of one of them. */
export const LEAST_GROUP = 3
/* less than this rounds to nothing */
const LEAST_SHARE = 0.005
export interface Share {
  key: string
  share: number
}
/** What the whole group earned on each item, the most first. */
export function groupOf({ scoring, learners }: Module): Share[] {
  const earned = (key: string) => sumOf(learners, learner => learner.marks.find(mark => mark.key === key)?.earned ?? 0)
  return scoring.items
    .map(({ key, marks }) => ({ key, share: marks ? earned(key) / (marks * learners.length) : 0 }))
    .toSorted((one, two) => two.share - one.share)
}
export interface Lost {
  item: Item
  share: number
}
/** The share of each item the whole group has not earned yet, the largest first. An item that nobody ran is left out. */
export function lostBy(module: Module, most: number): Lost[] {
  if (module.learners.length < LEAST_GROUP) return []
  return module.scoring.items
    .map(item => {
      const marks = module.learners.map(learner => markOf(module, learner, item.key))
      const ran = marks.some(mark => mark.status !== 'na')
      return { item, share: ran ? sumOf(marks, lostOf) / (item.marks * marks.length) : 0 }
    })
    .filter(({ share }) => share >= LEAST_SHARE)
    .toSorted((one, two) => two.share - one.share)
    .slice(0, most)
}
/** What each item is worth beside the heaviest one. */
export function worthOf({ scoring }: Module): Share[] {
  const most = Math.max(1, ...scoring.items.map(item => item.marks))
  return scoring.items.map(({ key, marks }) => ({ key, share: marks / most })).toSorted((one, two) => two.share - one.share)
}

/** The newest runs of the checker and of these repos, the oldest first. */
export function runsOf(news: News, learners: readonly Learner[], most: number): Run[] {
  const all = [news.checker, ...learners.flatMap(one => news.learners[one.id] ?? [])]
  return all
    .flatMap(entry => (entry.state === 'ready' ? entry.runs.last : []))
    .toSorted((one, two) => two.at.localeCompare(one.at))
    .slice(0, most)
    .toReversed()
}
