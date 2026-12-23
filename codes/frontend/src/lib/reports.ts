// The reports there are, and what each one is read from.
import type { Site } from '@/lib/dto'
import { REPORT_NAME, type ReportName } from '@/lib/enums.generated'

/** Read from the repos themselves, so not there while the app does not read them. */
const FROM_GIT: ReadonlySet<ReportName> = new Set(['commits', 'days', 'languages', 'tools', 'tech', 'ai', 'models', 'claims'])
/** Read from the code host's API, which can be off on its own. */
export const FROM_HOST: ReadonlySet<ReportName> = new Set(['repos', 'runs'])

export const reportsOf = (site: Site): ReportName[] =>
  REPORT_NAME.filter(name => (site.activity || !FROM_GIT.has(name)) && (site.news || !FROM_HOST.has(name)))
