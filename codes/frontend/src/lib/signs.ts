// The sign of a thing whose data brings none: known by its key, by a word of its name, or by its place.
type Named = readonly (readonly [word: RegExp, icon: string])[]
const byName = (list: Named, name: string): string | undefined => list.find(([word]) => word.test(name))?.[1]

/** What a module is about. One that is not here yet is a folder. */
const MODULES: Readonly<Record<string, string>> = { hr: 'people', crm: 'chat', all: 'layers' }
export const moduleIcon = (key: string): string => MODULES[key] ?? 'folder'

/** Every module calls its projects project-1, project-2 and so on, and their titles change with the language: what tells
 *  them apart is their place. A box, a cube and layers look alike when small, so they stand far apart. */
const PROJECTS: readonly string[] = ['box', 'map', 'rocket', 'design', 'cube', 'layers']
export const projectIcon = (index: number): string => PROJECTS[index] ?? 'folder'
/** The colours the reports give the projects of a module, in the same order (HUES in digests/read.py). */
const PROJECT_HUES: readonly string[] = ['chart-2', 'chart-4', 'chart-6', 'chart-5', 'chart-3', 'chart-1']
export const projectHue = (index: number): string => `hue-${PROJECT_HUES[index] ?? 'chart-rest'}`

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

/** Who made a model, by the families `makers` in ai-insight.yml knows. */
const MODELS: Named = [
  [/opus|sonnet|haiku|fable|claude/i, 'tool-claude'],
  [/gpt|codex/i, 'tool-codex'],
  [/gemini/i, 'tool-gemini'],
]
export const modelIcon = (name: string): string => byName(MODELS, name) ?? 'chip'

/** The same as `events` in site.yml, which only the reports are sent. Any other event is a pulse: `play` already says that
 *  somebody started the run by hand. */
const EVENTS: Readonly<Record<string, string>> = {
  push: 'commit',
  pull_request: 'pull',
  workflow_dispatch: 'play',
  schedule: 'clock',
  dynamic: 'setting',
  release: 'tag',
}
export const eventIcon = (event: string): string => EVENTS[event] ?? 'pulse'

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
