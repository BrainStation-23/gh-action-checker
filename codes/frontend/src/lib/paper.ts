// The question paper as data: what the page shows. The server writes its files.
import type { Category, Guide, GuideModule, Item, Line, RawLine, Rules, Word } from '@/lib/dto'
import type { Words } from '@/lib/words'
import { passRule } from '@/lib/results'

export const lineOf = (line: RawLine): Line => (typeof line === 'string' ? { text: line } : line)
export interface Group {
  title: string
  items: Line[]
}

/** The shared groups, with the module's common list as its own group where config/guide.yml puts it. */
export function groupsOf(guide: Guide, module: GuideModule, words: Words): Group[] {
  const own: Group = { title: words.translate('paper.every', { module: module.title }), items: module.common.map(lineOf) }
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
  const kinds = Object.entries(rules.categories).map(([key, category]) => ({
    key,
    category,
    items: rules.items.filter(item => item.category === key),
  }))
  return { rule: passRule(rules, words), kinds }
}
