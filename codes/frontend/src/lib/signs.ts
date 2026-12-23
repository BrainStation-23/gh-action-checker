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
