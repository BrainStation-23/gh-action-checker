// Everything that can be found: the server's index, and what only the app knows, its pages and its switches.
import { DIGEST_NAME, LANGUAGES, REPORT_NAME, SEARCH_GROUP, type Veil } from '@/lib/enums.generated'
import type { PagePart } from '@/lib/dock'
import type { IndexLine } from '@/lib/dto'
import { nextLang } from '@/lib/lang'
import type { Place } from '@/lib/pages'
import { questionsOf } from '@/lib/questions'
import { isHidden, searchable } from '@/lib/veil'
import type { Words } from '@/lib/words'
import { REPORT_ICON } from '@/lib/enums'
import { tabsOf } from '@/modules/learner/lib/tabs'
import { DIGEST_ICON, digestLink } from '@/modules/reports/lib/digest'
import type { Findable } from '@/modules/search/lib/match'

export const GROUPS = ['recent', 'questions', 'pages', 'here', 'reports', ...SEARCH_GROUP, 'work', 'actions'] as const
export type Group = (typeof GROUPS)[number]
export const GROUP_ICON: Readonly<Record<Group, string>> = {
  recent: 'clock',
  here: 'list',
  questions: 'question',
  pages: 'columns',
  reports: 'report',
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
  files: 'download',
  addresses: 'api',
  settings: 'sliders',
  work: 'commit',
  actions: 'sliders',
}
const ACTIONS = { theme: 'moon', lang: 'lang', names: 'eye' } as const
export type Action = keyof typeof ACTIONS
const ACTION_TITLE: Readonly<Record<Action, (words: Words) => string>> = {
  theme: ({ translate }) => translate('theme'),
  lang: ({ lang }) => LANGUAGES[nextLang(lang)].switch,
  names: ({ translate }) => translate(isHidden() ? 'names.show' : 'names.hide'),
}

export interface Entry extends Findable, Omit<IndexLine, 'group' | 'note' | 'more'> {
  group: Group
  note: string
  action?: Action
  /** a part of the page on screen */
  part?: string
}

type Draft = Omit<Entry, 'rest'> & { more?: string }
/* a file is asked for by its kind, so that comes before its note */
const entry = ({ more = '', ...rest }: Draft): Entry => ({ ...rest, rest: rest.file ? `${more} ${rest.note}` : `${rest.note} ${more}` })

const pages = (tabs: readonly Place[], { translate }: Words) =>
  tabs.map(({ href, icon }) =>
    entry({
      key: href,
      group: 'pages',
      title: translate(`nav.${icon}`),
      note: translate(`seek.page.${icon}`),
      icon,
      href,
      more: translate(`seek.more.${icon}`),
    }),
  )

const questions = ({ translate, site }: Words) =>
  questionsOf(site).map(({ key, icon, href }) =>
    entry({
      key: `question-${key}`,
      group: 'questions',
      title: translate(`question.${key}`),
      note: '',
      more: translate(`question.more.${key}`),
      icon,
      href,
    }),
  )

const reports = ({ translate }: Words) =>
  REPORT_NAME.map(name =>
    entry({
      key: `/reports/${name}`,
      group: 'reports',
      title: translate(`rep.${name}`),
      note: translate(`seek.report.${name}`),
      icon: REPORT_ICON[name],
      href: `/reports/${name}`,
      more: `${name} ${translate('nav.report')}`,
    }),
  )

const drawn = ({ translate }: Words) =>
  DIGEST_NAME.map(name =>
    entry({
      key: digestLink(name),
      group: 'reports',
      title: translate(`dig.${name}`),
      note: translate(`dig.${name}.text`),
      icon: DIGEST_ICON[name],
      href: digestLink(name),
      more: `${name} ${translate('nav.report')}`,
    }),
  )

const here = (parts: readonly PagePart[], { translate }: Words) =>
  parts.map(([id, icon, name = translate(`jump.${id}`)]) =>
    entry({ key: `#${id}`, group: 'here', title: name, note: '', more: translate('onpage'), icon, part: id }),
  )

const actions = (words: Words) =>
  (Object.keys(ACTIONS) as Action[]).map(action =>
    entry({
      key: action,
      group: 'actions',
      title: ACTION_TITLE[action](words),
      note: words.translate(`seek.do.${action}`),
      icon: ACTIONS[action],
      action,
      more: words.translate(`seek.more.${action}`),
    }),
  )

/** The tabs of every learner, for whoever types a name and "commits". One word alone never brings them. */
const work = (learners: readonly IndexLine[], { translate, site }: Words) =>
  learners.flatMap(({ key, title, note = '', href = '', face }) =>
    tabsOf(site).map(([tab, icon]) =>
      entry({
        key: `${key}/${tab}`,
        group: 'work',
        title: `${title}: ${translate(`tab.${tab}`)}`,
        note,
        icon,
        href: `${href}?tab=${tab}`,
        more: `${tab} ${face?.repo ?? ''}`,
      }),
    ),
  )

interface Known {
  tabs: readonly Place[]
  parts: readonly PagePart[]
  lines: readonly IndexLine[]
  /** what the reader hides */
  hidden: readonly Veil[]
}
/** Nobody while people are hidden, and no word that tells what is hidden. */
const withoutHidden = (lines: readonly IndexLine[], hidden: readonly Veil[]) =>
  lines.flatMap(({ note = '', more = '', ...line }) =>
    (line.group === 'learners' && hidden.includes('person')) || !searchable(line.title, hidden)
      ? []
      : [{ ...line, note: searchable(note, hidden), more: searchable(more, hidden) }],
  )

export function entriesOf(words: Words, { tabs, parts, lines, hidden }: Known): Entry[] {
  const known = hidden.length ? withoutHidden(lines, hidden) : lines
  return [
    ...questions(words),
    ...pages(tabs, words),
    ...here(parts, words),
    ...drawn(words),
    ...reports(words),
    ...known.map(line => entry({ ...line, note: line.note ?? '' })),
    ...work(
      known.filter(line => line.group === 'learners'),
      words,
    ),
    ...actions(words),
  ]
}
