// What the address asks for: a module, one of its learners, a branch and a commit.
import type { Growth, GrowthRow, Grown, Learner, Module } from '@/lib/dto'

type Row = Growth['learners'][string]
/** A repo there is something to show of. */
export const isGrown = (row: Row | undefined): row is GrowthRow => row !== undefined && 'commits' in row

/** The one asked for, or else the repo with the most steps to look at. */
export function learnerOf(module: Module, query: URLSearchParams, growth: Growth): Learner | undefined {
  const asked = module.learners.find(one => one.id === query.get('learner'))
  if (asked) return asked
  const steps = ({ id }: Learner) => {
    const row = growth.learners[id]
    return isGrown(row) ? row.commits : 0
  }
  return [...module.learners].sort((one, next) => steps(next) - steps(one))[0]
}

/** The step the picture comes to rest at: the last one that counts, or the last of all when none does. */
export const restOf = ({ steps, locked }: Grown): number => (locked || steps.length) - 1

const SHORT = 8
export const shortSha = (sha: string) => sha.slice(0, SHORT)
/** The step a commit id stands for, -1 when the branch has no such commit. */
export const stepOf = ({ steps }: Grown, sha: string | null) =>
  sha ? steps.findIndex(step => step.sha.startsWith(sha.slice(0, SHORT))) : -1
