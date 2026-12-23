// Everything that can be found: the server's index, and what only the app knows, its pages and its switches.
import { REPORT_NAME, SEARCH_GROUP } from '@/lib/enums.generated'
import type { IndexLine } from '@/lib/dto'
import type { Words } from '@/lib/words'
import { REPORT_ICON } from '@/lib/enums'
import type { Findable } from '@/modules/search/lib/match'

export const GROUPS = ['recent', 'pages', ...SEARCH_GROUP, 'actions'] as const
export type Group = (typeof GROUPS)[number]
export const GROUP_ICON: Readonly<Record<Group, string>> = {
  recent: 'clock',
  pages: 'columns',
  learners: 'people',
  modules: 'folders',
  projects: 'folder',
  instructions: 'paper',
  rules: 'shield',
  steps: 'route',
  items: 'passed',
  stacks: 'cube',
  terms: 'book',
  documents: 'file',
  actions: 'sliders',
}
const ACTIONS = { theme: 'moon', lang: 'lang' } as const
export type Action = keyof typeof ACTIONS

export interface Entry extends Findable, Omit<IndexLine, 'group' | 'note' | 'more'> {
  group: Group
  note: string
  action?: Action
}
interface Tab {
  href: string
  icon: string
}

type Draft = Omit<Entry, 'rest'> & { more?: string }
const entry = ({ more = '', ...rest }: Draft): Entry => ({ ...rest, rest: `${rest.note} ${more}` })

const pages = (tabs: readonly Tab[], { t }: Words) =>
  tabs.map(({ href, icon }) =>
    entry({ key: href, group: 'pages', title: t(`nav.${icon}`), note: t(`seek.page.${icon}`), icon, href, more: t(`seek.more.${icon}`) }),
  )

const reports = ({ t }: Words) =>
  REPORT_NAME.map(name =>
    entry({
      key: `/reports/${name}`,
      group: 'pages',
      title: `${t('nav.report')}: ${t(`rep.${name}`)}`,
      note: t('seek.page.report'),
      icon: REPORT_ICON[name],
      href: `/reports/${name}`,
      more: name,
    }),
  )

const actions = ({ t }: Words) =>
  (Object.keys(ACTIONS) as Action[]).map(action =>
    entry({
      key: action,
      group: 'actions',
      title: t(action === 'lang' ? 'lang.switch' : 'theme'),
      note: t(`seek.do.${action}`),
      icon: ACTIONS[action],
      action,
      more: t(`seek.more.${action}`),
    }),
  )

export const entriesOf = (words: Words, tabs: readonly Tab[], lines: readonly IndexLine[]): Entry[] => [
  ...pages(tabs, words),
  ...reports(words),
  ...lines.map(line => entry({ ...line, note: line.note ?? '' })),
  ...actions(words),
]
