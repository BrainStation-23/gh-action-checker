// Written by `make enums` from codes/backend/app/enums.py. Do not edit.

/** a language of the pages */
export const LANG = ['en', 'bn'] as const
export type Lang = (typeof LANG)[number]

/** an answer of the API that a page is built from */
export const PAGE_NAME = ['site', 'results', 'how', 'guide', 'lang', 'activity'] as const
export type PageName = (typeof PAGE_NAME)[number]

/** how a check came out */
export const STATUS = ['pass', 'partial', 'fail', 'missing', 'na'] as const
export type Status = (typeof STATUS)[number]

/** a colour a settings file may name */
export const TONE = ['red', 'amber', 'blue', 'green', 'grey'] as const
export type Tone = (typeof TONE)[number]

/** where the reading of a repo stands */
export const REPO_STATE = ['ready', 'waiting', 'failed'] as const
export type RepoState = (typeof REPO_STATE)[number]

/** how a tool shows in a repo, the surest first */
export const PROOF_KIND = ['signed', 'setup', 'files', 'hint'] as const
export type ProofKind = (typeof PROOF_KIND)[number]

/** what a tool is: one that writes code, or a method such tools follow */
export const TOOL_KIND = ['assistant', 'method'] as const
export type ToolKind = (typeof TOOL_KIND)[number]

/** what a file is for */
export const FILE_KIND = ['code', 'test', 'docs', 'config', 'other'] as const
export type FileKind = (typeof FILE_KIND)[number]

/** the kind a commit message starts with */
export const COMMIT_KIND = ['feat', 'fix', 'test', 'docs', 'refactor', 'chore', 'other'] as const
export type CommitKind = (typeof COMMIT_KIND)[number]
