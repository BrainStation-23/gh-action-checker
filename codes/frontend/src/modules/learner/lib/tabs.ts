// The tabs of a learner's page, and what each one needs before it opens.
import type { Site } from '@/lib/dto'
import { late } from '@/lib/late'

export const Code = late(() => import('@/modules/learner/components/Code'))
export const History = late(() => import('@/modules/learner/components/History'))
export const LearnerActivity = late(() => import('@/modules/activity/components/LearnerActivity'))
export const LearnerAi = late(() => import('@/modules/activity/components/LearnerAi'))
export const Runs = late(() => import('@/modules/learner/components/Runs'))

const TABS = [
  ['marks', 'medal'],
  ['activity', 'pulse'],
  ['ai', 'spark'],
  ['code', 'code'],
  ['commits', 'commit'],
  ['branches', 'branch'],
  ['runs', 'play'],
  ['pulls', 'pull'],
] as const
export type Tab = (typeof TABS)[number][0]

export const iconOfTab = (tab: Tab): string => TABS.find(([key]) => key === tab)?.[1] ?? 'all'
export const tabsOf = (site: Site) =>
  TABS.filter(([key]) => (site.activity || (key !== 'activity' && key !== 'ai')) && (site.news || key !== 'runs'))

export const LOADS: Readonly<Record<Tab, () => unknown>> = {
  marks: () => undefined,
  activity: LearnerActivity.load,
  ai: LearnerAi.load,
  code: Code.load,
  commits: History.load,
  branches: History.load,
  runs: Runs.load,
  pulls: History.load,
}
