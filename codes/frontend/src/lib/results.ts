// The questions every results view asks of a module and its learners. What is scored, its categories, marks and
// bands come with the module.
import type { Band, Category, Item, Learner, Mark, Module, Part, Rules, Site, Status, Tone } from '@/lib/dto'
import { moduleIcon } from '@/lib/signs'
import type { Words } from '@/lib/words'

export const categoryOf = (module: Module, key: string): Category => module.scoring.categories[key] ?? { title: key }
export const toneOf = (tone: Tone | undefined) => `tone-${tone ?? 'grey'}`
/** A learner's id starts with the key of their module. */
export const moduleKeyOf = (id: string) => id.split('--')[0] ?? ''
export const statusWord = (module: { scoring: Module['scoring'] }, status: Status) => module.scoring.statuses[status].title
export const bandsOf = (module: Module): Band[] => [...module.scoring.bands].sort((one, two) => two.min - one.min)
export const toneOfBand = (module: Module, title: string): Tone | undefined => module.scoring.bands.find(band => band.title === title)?.tone
export const bandTone = (module: Module, title: string): string => toneOf(toneOfBand(module, title))

export function markOf(module: Module, learner: Learner, key: string): Mark {
  const found = learner.marks.find(mark => mark.key === key)
  const marks = module.scoring.items.find(item => item.key === key)?.marks ?? 0
  return found ?? { key, status: 'na', share: 0, earned: 0, marks, detail: '' }
}
export const statusOf = (learner: Learner, check: string): Status => learner.checks[check]?.status ?? 'na'

/** The name of a project alone: without its level before it, and without a bracket, "with" or comma after it. */
const shortTitle = (title: string) => title.replace(/^[^:]+:\s*/, '').split(/ \(| with |, /, 1)[0] ?? title
export const projectShort = (module: Module, key: string) => shortTitle(module.projects[key] ?? key)
type Counting = Pick<Words, 'translate' | 'num'>
/** "Project 1", by its place in the module. Nothing for one the module does not list. */
export function projectNumber({ translate, num }: Counting, module: Pick<Module, 'projects'>, key: string): string {
  const index = Object.keys(module.projects).indexOf(key)
  return index < 0 ? '' : translate('project.number', { n: num(index + 1) })
}
/** "Project 1 (Leads and Pipeline)", from its place, counted from 0, and its title. */
export const projectAt = ({ translate, num }: Counting, index: number, title: string): string =>
  translate('project.n', { n: num(index + 1), name: shortTitle(title) })
/** How people are shown a project everywhere. */
export function projectName(words: Counting, module: Pick<Module, 'projects'>, key: string): string {
  const index = Object.keys(module.projects).indexOf(key)
  const title = module.projects[key] ?? key
  return index < 0 ? shortTitle(title) : projectAt(words, index, title)
}
export const levelsOf = (module: Module) =>
  [...new Set([...Object.values(module.levels), ...module.learners.map(learner => learner.level)])].filter(Boolean)
/** With every module joined to one, the modules are its items. */
export const itemIcon = (site: Site, key: string) => site.icons.items[key] ?? moduleIcon(key)
/** An item in one word, for the head of a narrow column; one nobody shortened keeps its title. */
export const shortOf = ({ translate, has }: Pick<Words, 'translate' | 'has'>, { key, title }: Item) =>
  has(`short.${key}`) ? translate(`short.${key}`) : title
/** What the rules and the icons know a part by; its `name` is what the page calls it. */
export const keyOf = (part: Part): string => part.key ?? part.name ?? ''
/** "node (api)" and "node, react (Makefile)" have the logo of the stack they name first. */
const STACK = /^([\w-]+)(?:, [\w-]+)* \(/
export function partIcon(site: Site, key: string): string {
  const said = key.toLowerCase()
  const listed = site.icons.parts.find(([word]) => said.includes(word))?.[1]
  return listed ?? site.tech[STACK.exec(said)?.[1] ?? '']?.icon ?? 'tag'
}
export const average = <Row>(rows: Row[], pick: (row: Row) => number) =>
  rows.length ? rows.reduce((sum, row) => sum + pick(row), 0) / rows.length : 0
/** The group's share of its marks, from the marks themselves: each learner's percent is already rounded. */
export function meanOf(learners: Learner[]): number {
  const total = learners.reduce((sum, learner) => sum + learner.total, 0)
  return total ? (learners.reduce((sum, learner) => sum + learner.earned, 0) / total) * 100 : 0
}
export const lostOf = (mark: Mark) => Math.max(0, mark.marks - mark.earned)
/** What weighs nothing, such as a module not handed in, has no number: a 0 would say that it was judged. */
export const isWeighed = (mark: Mark) => mark.marks > 0
/** It is no part of an average either. */
export const weighed = (marks: Mark[]) => marks.filter(isWeighed)

/** Where a path stands in the repo when the checks or the history name it: a project may live in a folder. */
export const pathIn = ({ folder }: Pick<Learner, 'folder'>, path: string): string =>
  [folder, path === '.' ? '' : path].filter(Boolean).join('/')

/** "Name (BS0001)": the code in brackets is shown apart from the name. */
export function nameParts(name: string): { name: string; code: string } {
  const found = /^(.+?)\s*\(([^)]*)\)$/.exec(name)
  return { name: found?.[1] ?? name, code: found?.[2] ?? '' }
}
/** The fewest last words of a name that no other of these people's names ends with. */
export function shortName(name: string, among: readonly { name: string }[]): string {
  const words = nameParts(name).name.split(/\s+/)
  const others = among.filter(one => one.name !== name).map(one => ` ${nameParts(one.name).name}`)
  const from = words.findLastIndex((_, index) => !others.some(other => other.endsWith(` ${words.slice(index).join(' ')}`)))
  return words.slice(Math.max(0, from)).join(' ')
}

export const bucketOf = (site: Site, learner: Learner) => site.spread.findLastIndex(from => learner.percent >= from)

/* The parts of an item with what each is worth. An item's marks are shared equally by its parts, unless the check
   never finished or the item is judged as a whole: then `even` is false. */
export interface Worth extends Part {
  name: string
  worth: number
}
export interface ItemParts {
  mark: Mark
  even: boolean
  passed: number
  parts: Worth[]
  seen: Worth[]
}
export const qualityOf = (learner: Learner): Part[] =>
  Object.entries(learner.quality_parts).map(([key, part]) => ({ key, name: key, ...part }))
/* As scripts/scoring.py does: a name in only or except also means what begins with it and a dash or a bracket, so codeql
   is codeql-csharp too, and gitleaks is gitleaks (web), a repo of its own. */
const isNamed = (names: readonly string[], part: Part) => {
  const key = keyOf(part)
  return names.some(name => key === name || key.startsWith(`${name}-`) || key.startsWith(`${name} (`))
}
function checkedParts(learner: Learner, item: Item): Part[] {
  const found = item.check === 'quality' ? qualityOf(learner) : (learner.checks[item.check]?.items ?? [])
  return found.filter(part => (!item.only || isNamed(item.only, part)) && !isNamed(item.except ?? [], part))
}
export function partsOf(module: Module, learner: Learner, item: Item): ItemParts {
  const mark = markOf(module, learner, item.key)
  const found = checkedParts(learner, item)
  const counted = found.filter(part => part.status !== 'na')
  const passed = counted.filter(part => part.status === 'pass').length
  const even = counted.length > 0 && Math.abs(passed / counted.length - mark.share) < 0.001
  const named = (part: Part, worth: number): Worth => ({ ...part, name: part.name ?? item.title, worth })
  if (even)
    return { mark, even, passed, parts: found.map(part => named(part, part.status === 'na' ? 0 : mark.marks / counted.length)), seen: [] }
  return {
    mark,
    even,
    passed,
    seen: found.map(part => named(part, 0)),
    parts: [{ key: item.key, name: item.title, status: mark.status, detail: mark.detail, absent: mark.absent ?? false, worth: mark.marks }],
  }
}
export const isLost = (part: Worth) => part.status !== 'pass' && part.worth > 0
export const partId = (item: Item, part: Worth) => `${item.key}/${keyOf(part)}`

/** Whether the marks alone reach the pass mark. Half a tenth is rounding. */
export const isEnough = (rules: Rules, percent: number) => percent + 0.05 >= rules.pass

/** What passing takes, in one sentence. */
export function passRule(rules: Rules, { translate, list }: Pick<Words, 'translate' | 'list'>): string {
  const needed = rules.items.filter(item => rules.categories[item.category]?.required).map(item => item.title)
  const what = [
    rules.pass ? translate('pass.marks', { n: rules.pass }) : '',
    needed.length ? translate('pass.items', { list: list(needed) }) : '',
  ]
  return translate('pass.rule', { what: list(what.filter(Boolean)) })
}

export function projected(module: Module, learner: Learner, fixed: ReadonlySet<string>) {
  let extra = 0
  let open = false
  for (const item of module.scoring.items) {
    const { mark, parts } = partsOf(module, learner, item)
    const lost = parts.filter(isLost)
    const won = lost.filter(part => fixed.has(partId(item, part)))
    /* an item judged as a whole may have earned a part of its marks already */
    extra += Math.min(
      lostOf(mark),
      won.reduce((sum, part) => sum + part.worth, 0),
    )
    if (categoryOf(module, item.category).required && won.length < lost.length) open = true
  }
  const percent = Math.min(100, ((learner.earned + extra) / (learner.total || 100)) * 100)
  return { percent, passes: !open && isEnough(module.scoring, percent) }
}

/** Without a choice, the item with the most to win back. */
export function firstItem(module: Module, learner: Learner): string {
  const gain = (item: Item) => {
    const mark = markOf(module, learner, item.key)
    return mark.status === 'na' ? 0 : lostOf(mark)
  }
  return [...module.scoring.items].sort((one, two) => gain(two) - gain(one))[0]?.key ?? ''
}
/** The marks still to earn: up to the pass mark, or all that is lost in the items needed in full where that is more. */
export function leftToPass(module: Module, learner: Learner | undefined): number {
  const { scoring } = module
  const total = learner?.total ?? scoring.items.reduce((sum, item) => sum + item.marks, 0)
  return Math.max(0, (total * scoring.pass) / 100 - (learner?.earned ?? 0), leftInFull(module, learner))
}
const leftInFull = (module: Module, learner: Learner | undefined): number =>
  module.scoring.items
    .filter(item => module.scoring.categories[item.category]?.required)
    .map(item => {
      if (!learner) return item.marks
      const mark = markOf(module, learner, item.key)
      return mark.status === 'na' ? 0 : lostOf(mark)
    })
    .reduce((sum, marks) => sum + marks, 0)
export const itemsWithMarks = (module: Module, learner: Learner): { item: Item; mark: Mark }[] =>
  module.scoring.items.map(item => ({ item, mark: markOf(module, learner, item.key) }))
/** What to fix, the most marks first. An item that was not run is left out: the learner cannot win it back. */
export const toFix = (module: Module, learner: Learner) =>
  itemsWithMarks(module, learner)
    .filter(({ mark }) => mark.status !== 'na' && lostOf(mark) >= 0.05)
    .sort((one, two) => lostOf(two.mark) - lostOf(one.mark))
/** What keeps somebody from passing: an item that is needed in full, and, below the pass mark, whatever loses marks. */
function holdsBack({ scoring }: Module, learner: Learner) {
  const isShort = !isEnough(scoring, learner.percent)
  return ({ item, mark }: { item: Item; mark: Mark }) =>
    mark.status !== 'pass' && (isShort || scoring.categories[item.category]?.required === true)
}
/** The items that keep people from passing: the one that holds back the most people first, then the dearest. */
export function stopsOf(module: Module) {
  const open = module.learners
    .filter(learner => !learner.passed)
    .flatMap(learner =>
      toFix(module, learner)
        .filter(holdsBack(module, learner))
        .map(one => ({ ...one, learner })),
    )
  return module.scoring.items
    .map(item => open.filter(one => one.item.key === item.key))
    .flatMap(found =>
      found[0]
        ? [{ item: found[0].item, people: found.map(one => one.learner), lost: found.reduce((sum, one) => sum + lostOf(one.mark), 0) }]
        : [],
    )
    .sort((one, two) => two.people.length - one.people.length || two.lost - one.lost)
}

/** A check's detail as separate reasons: "a; b: x, y" is two. */
export const reasonsOf = (detail: string | undefined) =>
  (detail ?? '')
    .split('; ')
    .map(part => part.trim())
    .filter(Boolean)

export const learnerChoices = (module: Module, linkTo: (id: string) => string) =>
  module.learners.map(({ id, name, repo }) => ({ value: linkTo(id), label: name, face: { name, repo } }))

export const countOrDash = ({ digits }: Pick<Words, 'digits'>, count: number | null | undefined): string =>
  count === null || count === undefined ? '-' : digits(count)
