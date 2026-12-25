import type { Activity } from '@/lib/dto/activity'
import type { Growth } from '@/lib/dto/growth'
import type { Guide, How } from '@/lib/dto/guide'
import type { News } from '@/lib/dto/host'
import type { Past } from '@/lib/dto/past'
import type { Results, TechAnswer } from '@/lib/dto/results'
import type { Site } from '@/lib/dto/site'
import type { PageName, SearchGroup } from '@/lib/enums.generated'

/** One thing that can be found (codes/backend/app/modules/search/lines.py). */
export interface IndexLine {
  key: string
  group: SearchGroup
  title: string
  note?: string
  icon: string
  href?: string
  /** words that find it and are never shown */
  more?: string
  /** a text to show on the page it opens */
  sought?: string
  /** the address of the file it saves, still without the language */
  file?: string
  percent?: number
  face?: { name: string; repo: string }
}

export interface Answers extends Record<PageName, unknown> {
  site: Site
  results: Results
  how: How
  guide: Guide
  lang: Record<string, string>
  activity: Activity
  host: News
  tech: TechAnswer
  growth: Growth
  past: Past
  search: { lines: IndexLine[] }
}
