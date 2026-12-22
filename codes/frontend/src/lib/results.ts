// The questions every results view asks of a module and its learners. What is scored, its categories, marks and
// bands come with the module.
import type { Band, Category, Item, Learner, Mark, Module, Part, Site, Status, Tone } from '@/lib/dto'

export const OPEN: ReadonlySet<Status> = new Set(['partial', 'fail', 'missing'])
export const categoryOf = (module: Module, key: string): Category => module.scoring.categories[key] ?? { title: key }
export const toneOf = (tone: Tone | undefined) => `tone-${tone ?? 'grey'}`
export const statusWord = (module: { scoring: Module['scoring'] }, status: Status) => module.scoring.statuses[status]?.title ?? status
export const bandsOf = (module: Module): Band[] => [...module.scoring.bands].sort((one, two) => two.min - one.min)
export const bandTone = (module: Module, title: string): string => toneOf(module.scoring.bands.find(band => band.title === title)?.tone)

export function markOf(module: Module, learner: Learner, key: string): Mark {
  const found = learner.marks.find(mark => mark.key === key)
  const marks = module.scoring.items.find(item => item.key === key)?.marks ?? 0
  return found ?? { key, status: 'na', share: 0, earned: 0, marks, detail: '' }
}
export const statusOf = (learner: Learner, check: string): Status => learner.checks[check]?.status ?? 'na'

export const projectTitle = (module: Module, key: string) => (module.projects[key] ?? key).replace(/^[^:]+:\s*/, '')
export const projectShort = (module: Module, key: string) =>
  projectTitle(module, key)
    .split(' (')[0]
    ?.split(/ with |, /)[0] ?? key
export const levelsOf = (module: Module) =>
  [...new Set([...Object.values(module.levels), ...module.learners.map(learner => learner.level)])].filter(Boolean)
export const stackName = (site: Site, key: string) => site.stacks[key] ?? key.charAt(0).toUpperCase() + key.slice(1)
export const itemIcon = (site: Site, key: string) => site.icons.items[key] ?? 'file'
export const average = <Row>(rows: Row[], pick: (row: Row) => number) =>
  rows.length ? rows.reduce((sum, row) => sum + pick(row), 0) / rows.length : 0
/** The group's share of its marks, from the marks themselves: each learner's percent is already rounded. */
export function meanOf(learners: Learner[]): number {
  const total = learners.reduce((sum, learner) => sum + learner.total, 0)
  return total ? (learners.reduce((sum, learner) => sum + learner.earned, 0) / total) * 100 : 0
}
export const lostOf = (mark: Mark) => Math.max(0, mark.marks - mark.earned)

/** "Name (BS0001)": the code in brackets is shown apart from the name. */
export function nameParts(name: string): { name: string; code: string } {
  const found = /^(.*?)\s*\(([^)]*)\)(.*)$/.exec(name)
  return found ? { name: `${found[1] ?? ''}${found[3] ?? ''}`.trim() || name, code: found[2] ?? '' } : { name, code: '' }
}
export const surname = (name: string) => nameParts(name).name.split(/\s+/).pop() ?? name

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
function checkedParts(learner: Learner, item: Item): Part[] {
  if (item.key === 'quality') return Object.entries(learner.quality_parts).map(([name, part]) => ({ name, ...part }))
  return (learner.checks[item.check]?.items ?? []).filter(
    part => (!item.only || item.only.includes(part.name ?? '')) && !item.except?.includes(part.name ?? ''),
  )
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
    parts: [{ name: item.title, status: mark.status, detail: mark.detail, worth: mark.marks }],
  }
}
export const isLost = (part: Worth) => part.status !== 'pass' && part.worth > 0
export const partId = (item: Item, part: Worth) => `${item.key}/${part.name}`

export function projected(module: Module, learner: Learner, fixed: ReadonlySet<string>) {
  let extra = 0
  let passes = true
  for (const item of module.scoring.items) {
    const lost = partsOf(module, learner, item).parts.filter(isLost)
    const won = lost.filter(part => fixed.has(partId(item, part)))
    extra += won.reduce((sum, part) => sum + part.worth, 0)
    if (categoryOf(module, item.category).required && won.length < lost.length) passes = false
  }
  return { percent: Math.min(100, ((learner.earned + extra) / (learner.total || 100)) * 100), passes }
}

/** Without a choice, the item with the most to win back. */
export function firstItem(module: Module, learner: Learner): string {
  const gain = (item: Item) => {
    const mark = markOf(module, learner, item.key)
    return mark.status === 'na' ? 0 : lostOf(mark)
  }
  return [...module.scoring.items].sort((one, two) => gain(two) - gain(one))[0]?.key ?? ''
}
/** What to fix, the most marks first. An item that was not run is left out: the learner cannot win it back. */
export const toFix = (module: Module, learner: Learner) =>
  module.scoring.items
    .map(item => ({ item, mark: markOf(module, learner, item.key) }))
    .filter(({ mark }) => mark.status !== 'na' && lostOf(mark) >= 0.05)
    .sort((one, two) => lostOf(two.mark) - lostOf(one.mark))

/** A check's detail as separate reasons: "a; b: x, y" is two. */
export const reasonsOf = (detail: string | undefined) =>
  (detail ?? '')
    .split('; ')
    .map(part => part.trim())
    .filter(Boolean)
