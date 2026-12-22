// The shapes app/api sends. Keys are the ones the scripts and config files use.
export type Status = "pass" | "partial" | "fail" | "missing" | "na";
export type Tone = "red" | "amber" | "blue" | "green" | "grey";

export interface Part {
  name?: string;
  title?: string;
  status: Status;
  detail?: string;
  errors?: number;
  stack?: string;
  path?: string;
  passed?: number | null;
  failed?: number | null;
  skipped?: number | null;
  coverage?: number | null;
  seconds?: number | null;
  command?: string;
}
export interface Check { status: Status; detail: string; items: Part[] }
export interface Mark { key: string; status: Status; share: number; earned: number; marks: number; detail: string }
export interface Learner {
  id: string; name: string; project: string; level: string; track: string;
  stacks: { stack: string; path: string }[];
  repo: string; commit: string; branch: string; passed: boolean;
  needs: string[]; should: string[];
  earned: number; total: number; percent: number; band: string;
  marks: Mark[];
  checks: Record<string, Check>;
  quality_parts: Record<string, { status: Status; detail: string }>;
}
export interface Item { key: string; title: string; short?: string; check: string; category: string; marks: number; only?: string[]; except?: string[] }
export interface Category { title: string; required?: boolean; tone?: Tone; note?: string }
export interface Band { min: number; title: string; tone?: Tone }
export interface Rules {
  statuses: Record<Status, { title: string }>;
  categories: Record<string, Category>;
  partial: "ratio" | "half" | "none";
  items: Item[];
  bands: Band[];
}
export interface Module {
  key: string; title: string; week: string; active: boolean;
  projects: Record<string, string>; levels: Record<string, string>;
  scoring: Rules; updated: string; run: string; learners: Learner[];
}
export interface Results { modules: Module[] }

export interface Term { term: string; aliases?: string[]; kind: string; what: string }
export interface Flow {
  stages: string[][]; optional: string[];
  icons: Record<string, string>; checks: Record<string, string[]>;
}
export interface LearnerLimits { cacheMinutes: number; commitsPerPage: number; compareBranches: number; maxFileKb: number; maxFound: number; openDiffLines: number }
export interface Site {
  version: string; repo: string; updated: string; run: string; learners: number; languages: string[]; terms: Term[];
  icons: { items: Record<string, string>; categories: Record<string, string> };
  stacks: Record<string, string>; spread: number[]; flow: Flow; learner: LearnerLimits; footer: string[];
}
export interface Stop { title: string; what: string; steps: string[]; facts: [string, string | string[]][]; minutes: number | null }
export interface How { stops: Record<string, Stop>; scoring: Rules }

export interface Line { text: string; example?: string; code?: string; table?: { head: string[]; rows: string[][] } }
export type RawLine = string | Line;
export interface Story {
  project: string; title: string; who?: string; problem?: string; story?: string[]; task?: string; start?: string;
  needs?: RawLine[]; done?: RawLine[]; ui?: RawLine[]; decide?: RawLine[]; out?: string; time?: string; brief?: string;
}
export type RuleKey = "must" | "must_not" | "should" | "should_not" | "good" | "yours";
export type RuleLists = Partial<Record<RuleKey, RawLine[]>>;
export interface Word { term: string; means: string }
export interface GuideModule {
  key: string; title: string; week: string; active: boolean; scoring: Rules; stories: Story[];
  common: RawLine[]; words: Word[]; rules: RuleLists;
}
export interface GuideLink { title: string; doc?: string; href?: string; icon?: string }
export interface PathStep { title: string; text: string; icon?: string; focal?: boolean }
export interface Guide {
  title: string; lede: string; path: PathStep[]; rules: RuleLists; links: GuideLink[];
  paper: { title: string; lede: string; instructions: ({ group: string; items: RawLine[] } | { module: true })[]; words: Word[] };
  modules: GuideModule[];
}
export interface Doc { path: string; text: string; docs: Record<string, string> }
export interface SyncState { running: boolean; last: { ok: boolean; at: string; steps: { name: string; ok: boolean; tail: string[] }[] } | null }
