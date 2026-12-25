import type { Rules } from '@/lib/dto/results'
import type { RuleKey, SettingLayer, Status } from '@/lib/enums.generated'

export interface Stop {
  title: string
  what: string
  steps: string[]
  /** its label, what it says, its icon */
  facts: [string, string | string[], string][]
  minutes: number | null
  /** what comes in, who does the work (an icon and a name), and what goes out */
  gets: string
  who: [string, string]
  gives: string
  parts: StopPart[]
}
/** What a result of a part follows from, or something worth knowing about it. */
export interface PartRule {
  key: Status | 'note'
  text: string
}
/** A number in force, and the modules it is for when they do not agree. */
export interface Limit {
  value: number
  of: readonly string[]
}
/** One thing a stop does. Its text may hold {limits} that the checker's settings say. */
export interface StopPart {
  name: string
  text: string
  by: string
  icon: string
  run: string
  reads?: string[]
  logos?: string[]
  /** the page of this site that shows it */
  href?: string
  limits: Record<string, readonly Limit[]>
  rules: PartRule[]
  /** what it looks at one by one */
  points: { name: string; text: string }[]
  /** the marks of the scored items it decides, alone or with other parts */
  items: Record<string, number>
  /** the marks of all items are added up here */
  tally?: boolean
}
/** One setting as an example, and what each layer of settings says of it. */
export interface Layers {
  setting: string
  says: Record<SettingLayer, string>
}
/** Some jobs that may do the same. */
export interface Room {
  key: string
  jobs: string[]
  /** what is on its door; crossed out when it is `shut` */
  sign: string
  shut: boolean
}
export interface How {
  stops: Record<string, Stop>
  scoring: Rules
  layers: Layers
  rooms: Room[]
  /** what else keeps a run safe, each with its sign */
  safe: [key: string, icon: string][]
}

export interface Line {
  text: string
  example?: string
  code?: string
  table?: { head: string[]; rows: string[][] }
}
export type RawLine = string | Line
export interface Story {
  project: string
  title: string
  level?: string
  who?: string
  problem?: string
  story?: string[]
  task?: string
  start?: string
  needs?: RawLine[]
  done?: RawLine[]
  ui?: RawLine[]
  decide?: RawLine[]
  out?: string
  time?: string
  brief?: string
}
export type RuleLists = Partial<Record<RuleKey, RawLine[]>>
export interface Word {
  term: string
  means: string
}
export interface GuideModule {
  key: string
  title: string
  week: string
  active: boolean
  scoring: Rules
  stories: Story[]
  common: RawLine[]
  words: Word[]
  rules: RuleLists
}
export interface GuideLink {
  title: string
  doc?: string
  href?: string
  icon?: string
}
export interface PathStep {
  title: string
  text: string
  icon?: string
  focal?: boolean
}
export interface Guide {
  title: string
  lede: string
  path: PathStep[]
  rules: RuleLists
  links: GuideLink[]
  paper: { title: string; lede: string; instructions: ({ group: string; items: RawLine[] } | { module: true })[]; words: Word[] }
  modules: GuideModule[]
}
export interface Doc {
  path: string
  text: string
  docs: Record<string, string>
}
