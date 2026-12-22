// The question paper as data: what the page shows, and the same words as a document and a workbook.
import type { Category, Guide, GuideModule, Item, Line, RawLine, Rules, Story, Word } from '@/lib/dto'
import type { Words } from '@/lib/words'
import type { Block } from '@/lib/files/blocks'
import type { Paper } from '@/lib/files/save'
import type { Sheet } from '@/lib/files/xlsx'

export const lineOf = (line: RawLine): Line => (typeof line === 'string' ? { text: line } : line)
export interface Group {
  title: string
  items: Line[]
}

/** The shared groups, with the module's common list as its own group where config/guide.yml puts it. */
export function groupsOf(guide: Guide, module: GuideModule, words: Words): Group[] {
  const own: Group = { title: words.t('paper.every', { module: module.title }), items: module.common.map(lineOf) }
  const listed = guide.paper.instructions
  const placed = listed.some(entry => 'module' in entry) ? listed : [...listed, { module: true as const }]
  return placed
    .map(entry => ('module' in entry ? own : { title: entry.group, items: entry.items.map(lineOf) }))
    .filter(group => group.items.length)
}
export const wordsOf = (guide: Guide, module: GuideModule): Word[] => [...guide.paper.words, ...module.words]

export interface Kind {
  key: string
  category: Category
  items: Item[]
}
/** The items under their category, and the sentence that says what passing takes. */
export function marking(rules: Rules, words: Words): { rule: string; kinds: Kind[] } {
  const needed = rules.items.filter(item => rules.categories[item.category]?.required).map(item => item.title)
  const kinds = Object.entries(rules.categories).map(([key, category]) => ({
    key,
    category,
    items: rules.items.filter(item => item.category === key),
  }))
  return { rule: words.t('pass.rule', { list: words.list(needed) }), kinds }
}

export interface Chosen {
  stories: (Story & { number: number })[]
  deadline: string
}
const link = (story: Story) => (story.brief ? new URL(`/docs/${story.brief}`, location.href).href : '')

function storyBlocks(story: Chosen['stories'][number], { t, digits }: Words): Block[] {
  const example = (line: Line) => (line.example ? t('example', { text: line.example }) : '')
  const list = (key: 'needs' | 'ui' | 'decide', numbered: boolean): Block[] =>
    (story[key] ?? [])
      .map(lineOf)
      .map((line, at) => ({ kind: 'item', label: numbered ? `${digits(at + 1)}.` : '-', text: line.text, note: example(line) }))
  const part = (title: string, blocks: Block[]): Block[] => (blocks.length ? [{ kind: 'h3', text: title }, ...blocks] : [])
  const text = (value: string | undefined): Block[] => (value ? [{ kind: 'p', text: value }] : [])
  return [
    { kind: 'h1', text: `${t('paper.project', { n: story.number })}: ${story.title}` },
    { kind: 'meta', text: [story.who && t('paper.for', { who: story.who }), story.time, story.project].filter(Boolean).join(' · ') },
    ...part(t('paper.story'), (story.story ?? []).flatMap(text)),
    ...part(t('paper.task'), text(story.task)),
    ...part(t('paper.start'), text(story.start)),
    ...part(t('paper.needs'), list('needs', true)),
    ...part(t('paper.ui'), list('ui', false)),
    ...part(t('paper.decide'), story.decide?.length ? [...list('decide', false), { kind: 'p', text: t('paper.decide.note') }] : []),
    ...part(t('paper.out'), text(story.out)),
    ...(story.brief ? [{ kind: 'meta', text: `${t('spec.read')}: ${link(story)}` } as const] : []),
  ]
}

export function projectsPaper(guide: Guide, module: GuideModule, chosen: Chosen, words: Words): Paper {
  const { t } = words
  const title = `${module.title} · ${guide.paper.title}`
  const deadline = chosen.deadline ? `${t('paper.deadline')}: ${chosen.deadline}` : ''
  const some = chosen.stories.length < module.stories.length ? `-${chosen.stories.map(story => story.project).join('-')}` : ''
  const sheets = (): Sheet[] => [
    { name: t('nav.paper'), widths: [80], rows: [[{ value: title, style: 'title' }], ...(deadline ? [[deadline]] : [])] },
    {
      name: t('paper.projects'),
      header: true,
      widths: [12, 24, 30, 80, 60, 60, 40, 50],
      rows: [
        ['', t('paper.name'), t('paper.who'), t('paper.story'), t('paper.task'), t('paper.start'), t('paper.out'), t('spec')],
        ...chosen.stories.map(story => [
          story.project,
          story.title,
          story.who ?? '',
          (story.story ?? []).join('\n\n'),
          story.task ?? '',
          story.start ?? '',
          story.out ?? '',
          link(story),
        ]),
      ],
    },
    {
      name: t('paper.needs'),
      header: true,
      widths: [12, 6, 22, 60, 44, 10, 30],
      rows: [
        [t('project'), '#', t('category'), t('paper.needs'), t('example.head'), t('done'), t('notes')],
        ...chosen.stories.flatMap(story =>
          (['needs', 'ui'] as const).flatMap(key =>
            (story[key] ?? [])
              .map(lineOf)
              .map((line, at) => [story.project, at + 1, t(`paper.${key}`), line.text, line.example ?? '', '', '']),
          ),
        ),
      ],
    },
    {
      name: t('paper.decide'),
      header: true,
      widths: [12, 50, 50, 50],
      rows: [
        [t('project'), t('paper.decide'), t('example.head'), t('paper.decide.note')],
        ...chosen.stories.flatMap(story =>
          (story.decide ?? []).map(lineOf).map(line => [story.project, line.text, line.example ?? '', '']),
        ),
      ],
    },
  ]
  const blocks = (): Block[] => [
    { kind: 'title', text: title },
    ...(deadline ? [{ kind: 'meta', text: deadline } as const] : []),
    ...chosen.stories.flatMap((story, at): Block[] => [{ kind: at ? 'split' : 'rule' }, ...storyBlocks(story, words)]),
  ]
  return { name: `${module.key}-question-paper${some}`, title, blocks, sheets }
}

export function instructionsPaper(guide: Guide, module: GuideModule, deadlineText: string, words: Words): Paper {
  const { t, digits } = words
  const title = `${module.title} · ${t('paper.instructions')}`
  const deadline = deadlineText ? `${t('paper.deadline')}: ${deadlineText}` : ''
  const groups = groupsOf(guide, module, words)
  const blocks = (): Block[] => [
    { kind: 'title', text: title },
    ...(deadline ? [{ kind: 'meta', text: deadline } as const] : []),
    { kind: 'rule' },
    ...groups.flatMap((group): Block[] => [
      { kind: 'h1', text: group.title },
      ...group.items.flatMap((line, at): Block[] => [
        { kind: 'item', label: `${digits(at + 1)}.`, text: line.text, note: line.example ? t('example', { text: line.example }) : '' },
        ...(line.code ? [{ kind: 'code', text: line.code } as const] : []),
        ...(line.table ? [{ kind: 'table', head: line.table.head, rows: line.table.rows } as const] : []),
      ]),
    ]),
  ]
  const sheets = (): Sheet[] => [
    {
      name: t('paper.instructions'),
      widths: [20, 6, 90, 60],
      header: true,
      rows: [
        [t('group'), '#', t('paper.instruction'), t('example.head')],
        ...groups.flatMap(group =>
          group.items.flatMap((line, at) => [
            [group.title, at + 1, line.text, line.code ?? line.example ?? ''],
            ...(line.table?.rows ?? []).map(row => ['', '', row[0] ?? '', row.slice(1).join(' · ')]),
          ]),
        ),
      ],
    },
  ]
  return { name: `${module.key}-instructions`, title, blocks, sheets }
}
