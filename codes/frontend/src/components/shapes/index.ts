// The loading shape of each page, by the first part of its address. A page without one waits on an empty ground.
import type { ComponentType } from 'react'
import { Digest } from '@/components/shapes/digest'
import { Growth } from '@/components/shapes/growth'
import { Docs, Endpoints, Guide, Paper } from '@/components/shapes/help'
import { Home } from '@/components/shapes/home'
import { How } from '@/components/shapes/how'
import { Learner } from '@/components/shapes/learner'
import { Reports } from '@/components/shapes/reports'
import { Results } from '@/components/shapes/results'
import { Activity, Run, Runs } from '@/components/shapes/work'

export const SHAPES: Readonly<Record<string, ComponentType>> = {
  '': Home,
  results: Results,
  learner: Learner,
  activity: Activity,
  runs: Runs,
  run: Run,
  growth: Growth,
  reports: Reports,
  digest: Digest,
  how: How,
  guide: Guide,
  paper: Paper,
  endpoints: Endpoints,
  docs: Docs,
}
