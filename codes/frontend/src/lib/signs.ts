// The sign of a thing whose data brings none: known by its key, by a word of its name, or by its place.
import type { Site } from '@/lib/dto'
import type { Tone } from '@/lib/enums.generated'

type Named = readonly (readonly [word: RegExp, icon: string])[]
const byName = (list: Named, name: string): string | undefined => list.find(([word]) => word.test(name))?.[1]

/** The ones the backend keeps (site.yml), from the first answer on. The pages have no list of their own. */
interface Kept {
  icons: Pick<Site['icons'], 'modules' | 'projects' | 'events' | 'bands'>
  hues: readonly string[]
}
let kept: Kept = { icons: { modules: {}, projects: [], events: {}, bands: {} }, hues: [] }
export const learnSigns = ({ icons, hues }: Kept): void => {
  kept = { icons, hues }
}

/** What a module is about. One that is not in the list yet is a folder. */
export const moduleIcon = (key: string): string => kept.icons.modules[key] ?? 'folder'
/** Every module calls its projects project-1, project-2 and so on, and their titles change with the language: what tells
 *  them apart is their place. */
export const projectIcon = (index: number): string => kept.icons.projects[index] ?? 'folder'
/** The colour the reports give a project too. */
export const projectHue = (index: number): string => `hue-${kept.hues[index] ?? 'chart-rest'}`
export const bandIcon = (tone: Tone = 'grey'): string => kept.icons.bands[tone] ?? 'medal'

const DOCUMENTS: Named = [
  [/readme/i, 'book'],
  [/architecture/i, 'it-arch'],
  [/security/i, 'shield'],
  [/submission|contributing/i, 'rule'],
  [/claude/i, 'tool-claude'],
  [/gemini/i, 'tool-gemini'],
  [/agents/i, 'spark'],
]
export const documentIcon = (name: string): string => byName(DOCUMENTS, name) ?? 'file'

/** What a section of the app's own documents is about. The documents are in English on every page. */
const SECTIONS: Named = [
  [/contents|read on/i, 'list'],
  [/entry, field by field/i, 'rows'],
  [/permitted stack|a stack/i, 'layers'],
  [/which projects need/i, 'folders'],
  [/examples by/i, 'copies'],
  [/tracks other/i, 'swap'],
  [/several repos|inside one run/i, 'branch'],
  [/two modules/i, 'columns'],
  [/some sections again|checked again/i, 'repeat'],
  [/own commands|^commands/i, 'terminal'],
  [/mistakes|something is wrong/i, 'issue'],
  [/start it|starts it/i, 'play'],
  [/^the jobs/i, 'server'],
  [/saves time/i, 'timer'],
  [/^the checks/i, 's-pass'],
  [/document is found/i, 'search'],
  [/lock/i, 'calendar'],
  [/commit gets its marks|start to end/i, 'route'],
  [/marks/i, 'medal'],
  [/settings/i, 'setting'],
  [/the results app/i, 'results'],
  [/the pages/i, 'pages'],
  [/it borrows/i, 'merged'],
  [/it looks for/i, 'eye'],
  [/stays current/i, 'sync'],
  [/patterns/i, 'design'],
  [/files and formats/i, 'files'],
  [/project structure|what is where/i, 'dir'],
  [/sonarcloud/i, 'it-sonar'],
  [/set up/i, 'flag'],
  [/secret leaks/i, 'it-secrets'],
  [/workflows are kept safe|security/i, 'shield'],
  [/before every push/i, 'commit'],
  [/reporting a problem/i, 'chat'],
  [/work on the checker/i, 'code'],
  [/add something/i, 'plus'],
  [/a person/i, 'user'],
  [/a module/i, 'cube'],
  [/a project/i, 'folder'],
  [/this repo holds/i, 'box'],
  [/the parts/i, 'it-arch'],
  [/বাংলা/, 'lang'],
]
export const sectionIcon = (name: string): string => byName(SECTIONS, name) ?? 'paper'

/** What started a run. An event that is not in the list is a pulse: `play` already says that somebody started it by hand. */
export const eventIcon = (event: string): string => kept.icons.events[event] ?? 'pulse'

/** The most telling word first: "Docker build" is about Docker, "Build and test" about the tests. */
const WORKFLOWS: Named = [
  [/dependabot|renovate/i, 'sync'],
  [/docker|image|container/i, 'it-docker'],
  [/deploy|release|publish|pages|\bsite\b/i, 'rocket'],
  [/lint|format/i, 'it-lint'],
  [/secur|secret|scan|codeql|trivy|semgrep/i, 'shield'],
  [/sonar|quality/i, 'it-quality'],
  [/\btest|e2e/i, 'it-test'],
  [/check|verify/i, 'passed'],
  [/build/i, 'box'],
  [/\bci\b/i, 'play'],
]
export const workflowIcon = (name: string): string => byName(WORKFLOWS, name) ?? 'diagram'
