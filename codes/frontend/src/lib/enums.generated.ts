// Written by `make enums` from codes/backend/app/enums.py and resources/config/langs.yml. Do not edit.

/** how an address of the API is asked */
export const HTTP_METHOD = ['GET', 'POST'] as const
export type HttpMethod = (typeof HTTP_METHOD)[number]

/** where an address takes a value */
export const PARAM_PLACE = ['path', 'query', 'header'] as const
export type ParamPlace = (typeof PARAM_PLACE)[number]

/** an API of a code host that the app can read */
export const HOST_KIND = ['github', 'gitlab'] as const
export type HostKind = (typeof HOST_KIND)[number]

/** a page of the code host that the site links to */
export const HOST_LINK = ['repo', 'commit', 'file', 'folder', 'pull', 'run'] as const
export type HostLink = (typeof HOST_LINK)[number]

/** what a check that passed in part earns */
export const PART_SHARE = ['ratio', 'half', 'none'] as const
export type PartShare = (typeof PART_SHARE)[number]

/** a list of the guide's rules */
export const RULE_KEY = ['must', 'must_not', 'should', 'should_not', 'good', 'yours'] as const
export type RuleKey = (typeof RULE_KEY)[number]

/** what a repo is worked on with */
export const USE_KIND = ['assistant', 'method', 'model', 'language'] as const
export type UseKind = (typeof USE_KIND)[number]

/** where a setting is written, the one that wins first */
export const SETTING_LAYER = ['learner', 'module', 'repo', 'conf'] as const
export type SettingLayer = (typeof SETTING_LAYER)[number]

/** a language of the pages */
export const LANG = ['en', 'bn'] as const
export type Lang = (typeof LANG)[number]

/** an answer of the API that a page is built from */
export const PAGE_NAME = ['site', 'results', 'how', 'guide', 'lang', 'activity', 'host', 'tech', 'growth', 'past'] as const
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
export const PROOF_KIND = ['signed', 'log', 'setup', 'files', 'credit', 'named', 'hint'] as const
export type ProofKind = (typeof PROOF_KIND)[number]

/** what a technology does in a repo */
export const TECH_KIND = ['framework', 'library', 'data', 'science', 'delivery', 'tests', 'quality'] as const
export type TechKind = (typeof TECH_KIND)[number]

/** what a line of the search index is */
export const SEARCH_GROUP = [
  'learners',
  'modules',
  'projects',
  'instructions',
  'rules',
  'steps',
  'items',
  'stacks',
  'terms',
  'documents',
  'files',
  'addresses',
  'settings',
] as const
export type SearchGroup = (typeof SEARCH_GROUP)[number]

/** what a tool is: one that writes code, or a method such tools follow */
export const TOOL_KIND = ['assistant', 'method'] as const
export type ToolKind = (typeof TOOL_KIND)[number]

/** where a model's name was found, the surest first */
export const MODEL_SOURCE = ['signed', 'log', 'setup', 'mention'] as const
export type ModelSource = (typeof MODEL_SOURCE)[number]

/** how much one find is worth, the most first */
export const STRENGTH = ['sure', 'likely', 'hint'] as const
export type Strength = (typeof STRENGTH)[number]

/** what a sample of a find is */
export const SAMPLE_KIND = ['commit', 'file', 'branch'] as const
export type SampleKind = (typeof SAMPLE_KIND)[number]

/** what an entry in a log of the work with AI tells of: a person's part first, then the tool's */
export const LOG_EVENT = [
  'prompt',
  'answer',
  'approval',
  'sent_back',
  'step',
  'question',
  'helper',
  'paper',
  'check',
  'stage',
  'other',
] as const
export type LogEvent = (typeof LOG_EVENT)[number]

/** how far a stage of a method is */
export const STAGE_STATE = ['done', 'doing', 'waiting', 'open', 'skipped'] as const
export type StageState = (typeof STAGE_STATE)[number]

/** the part of a method a stage belongs to, in the order they come */
export const STAGE_PHASE = ['start', 'ideation', 'inception', 'construction', 'operation', 'other'] as const
export type StagePhase = (typeof STAGE_PHASE)[number]

/** what a document says is in the repo */
export const CLAIM_KIND = ['link', 'path', 'command'] as const
export type ClaimKind = (typeof CLAIM_KIND)[number]

/** something to look at in one repo, read from its copy */
export const REPO_PART = [
  'refs',
  'tree',
  'latest',
  'text',
  'commits',
  'commit',
  'compare',
  'graph',
  'blame',
  'search',
  'work',
  'origins',
] as const
export type RepoPart = (typeof REPO_PART)[number]

/** what a file is for */
export const FILE_KIND = ['code', 'test', 'config', 'docs', 'other'] as const
export type FileKind = (typeof FILE_KIND)[number]

/** the kind a commit message starts with, in the order the charts draw them: neighbours differ for every eye */
export const COMMIT_KIND = ['feat', 'test', 'chore', 'docs', 'fix', 'refactor', 'other'] as const
export type CommitKind = (typeof COMMIT_KIND)[number]

/** how many lines a commit changed, the fewest first */
export const COMMIT_SIZE = ['tiny', 'small', 'medium', 'large', 'huge'] as const
export type CommitSize = (typeof COMMIT_SIZE)[number]

/** something good a commit does */
export const HABIT = ['typed', 'small', 'tested', 'written'] as const
export type Habit = (typeof HABIT)[number]

/** something that can stand in a repo for the first time */
export const MILESTONE = ['readme', 'aidlc', 'code', 'test', 'api', 'linter', 'docker', 'ci'] as const
export type Milestone = (typeof MILESTONE)[number]

/** something measured about how a repo grew: a part of a whole */
export const GROWTH_SIGN = ['steps', 'small', 'days', 'docs', 'tests', 'kept'] as const
export type GrowthSign = (typeof GROWTH_SIGN)[number]

/** a part of the site that can be down on its own */
export const SITE_PART = ['files', 'pages', 'history', 'code_host', 'store', 'log', 'disk', 'git'] as const
export type SitePart = (typeof SITE_PART)[number]

/** how a run of a workflow came out */
export const RUN_RESULT = ['passed', 'failed', 'stopped', 'running'] as const
export type RunResult = (typeof RUN_RESULT)[number]

/** what came of asking the code host about a run */
export const HOST_SAYS = ['ready', 'sign_in', 'limit', 'missing', 'silent'] as const
export type HostSays = (typeof HOST_SAYS)[number]

/** what kept a card of a page from being shown */
export const CARD_TROUBLE = ['offline', 'silent', 'server', 'absent', 'garbled', 'code', 'drawing'] as const
export type CardTrouble = (typeof CARD_TROUBLE)[number]

/** where in a reader's browser something broke that the server's log is told of */
export const PAGE_FAULT = ['card', 'question', 'script', 'promise'] as const
export type PageFault = (typeof PAGE_FAULT)[number]

/** how bad a code scanner says a thing it found is, the worst first */
export const FINDING_LEVEL = ['error', 'warning', 'note'] as const
export type FindingLevel = (typeof FINDING_LEVEL)[number]

/** what a line of a job's log is */
export const LOG_MARK = ['plain', 'group', 'command', 'notice', 'warning', 'error'] as const
export type LogMark = (typeof LOG_MARK)[number]

/** a group of addresses of the API, in the order its page lists them */
export const API_PART = ['pages', 'repos', 'runs', 'reports', 'trainer', 'upkeep'] as const
export type ApiPart = (typeof API_PART)[number]

/** one way an address of the API can answer: as asked, at an edge, or not at all */
export const API_CASE = [
  'ready',
  'spare',
  'started',
  'noted',
  'same',
  'bangla',
  'empty',
  'past_end',
  'waiting',
  'old',
  'faulty',
  'limit',
  'sign_in',
  'gone',
  'off',
  'wrong_host',
  'stranger',
  'hidden',
  'locked',
  'unknown',
  'busy',
  'long',
  'value',
  'filter',
  'needed',
  'body',
  'often',
  'broke',
  'down',
] as const
export type ApiCase = (typeof API_CASE)[number]

/** a file that takes the API into another tool */
export const COLLECTION_NAME = [
  'postman',
  'postman-here',
  'postman-server',
  'insomnia',
  'bruno',
  'http',
  'openapi-json',
  'openapi-yaml',
] as const
export type CollectionName = (typeof COLLECTION_NAME)[number]

/** a report: what one row of it is */
export const REPORT_NAME = [
  'learners',
  'checks',
  'commits',
  'days',
  'languages',
  'tools',
  'tech',
  'repos',
  'runs',
  'ai',
  'models',
  'parts',
  'claims',
] as const
export type ReportName = (typeof REPORT_NAME)[number]

/** a drawn report: the whole group for those who lead it, or one person for that person */
export const DIGEST_NAME = ['group', 'student'] as const
export type DigestName = (typeof DIGEST_NAME)[number]

/** how a part of a drawn report is drawn */
export const PICTURE = ['scale', 'steps', 'facts', 'stairs', 'grid', 'dials', 'columns', 'holders', 'fixes', 'tiles'] as const
export type Picture = (typeof PICTURE)[number]

/** what a column of a report holds, which decides how it is written, filtered and sorted */
export const COLUMN_KIND = ['text', 'choice', 'number', 'percent', 'day', 'moment', 'period'] as const
export type ColumnKind = (typeof COLUMN_KIND)[number]

/** what stands under a column of numbers */
export const COLUMN_TOTAL = ['none', 'sum', 'mean'] as const
export type ColumnTotal = (typeof COLUMN_TOTAL)[number]

/** a stretch of time the rows of a report are added up by */
export const PERIOD = ['by_day', 'by_week', 'by_month'] as const
export type Period = (typeof PERIOD)[number]

/** a file a report can be saved as */
export const EXPORT_FORMAT = ['xlsx', 'pdf', 'md', 'csv', 'json', 'html', 'docx', 'tsv', 'yaml'] as const
export type ExportFormat = (typeof EXPORT_FORMAT)[number]

/** what can be saved from the results and the question paper */
export const DOCUMENT_NAME = ['results', 'questions', 'instructions'] as const
export type DocumentName = (typeof DOCUMENT_NAME)[number]

/** a file one of these can be saved as */
export const DOCUMENT_FORMAT = ['pdf', 'docx', 'xlsx', 'html', 'md', 'txt'] as const
export type DocumentFormat = (typeof DOCUMENT_FORMAT)[number]

/** what the overall average does with a module somebody did not hand in */
export const MISSING = ['out', 'zero'] as const
export type Missing = (typeof MISSING)[number]

/** how many rows of a report come at once */
export const PAGE_SIZE = ['10', '25', '50', '100'] as const
export type PageSize = (typeof PAGE_SIZE)[number]

/** a fact the bar at the foot of the window can show */
export const DOCK_FIGURE = ['checked', 'next', 'running', 'learners'] as const
export type DockFigure = (typeof DOCK_FIGURE)[number]

/** what can tell who a person is, and can be hidden on the pages */
export const VEIL = ['person', 'branch', 'commit', 'date'] as const
export type Veil = (typeof VEIL)[number]

/** how the trainer's part of the site is reached */
export const TRAINER_DOOR = ['open', 'key', 'off'] as const
export type TrainerDoor = (typeof TRAINER_DOOR)[number]

/** how an alert goes out */
export const ALERT_WAY = ['chat', 'mail'] as const
export type AlertWay = (typeof ALERT_WAY)[number]

/** what an alert is about */
export const ALERT_KIND = ['run', 'fall', 'deadline'] as const
export type AlertKind = (typeof ALERT_KIND)[number]

/** what is known to have changed between two checks that gave other marks */
export const SHIFT_CAUSE = ['first', 'push', 'place', 'marking', 'checker', 'again'] as const
export type ShiftCause = (typeof SHIFT_CAUSE)[number]

/** how each language is written: langs.yml */
export const LANGUAGES = {
  en: {
    name: 'English',
    switch: 'Read in English',
    locale: 'en-GB',
    compact: 'short',
    filler: 'Learn hold mode di circa erat ',
    scale: 1,
  },
  bn: {
    name: 'বাংলা',
    switch: 'বাংলায় দেখুন',
    locale: 'bn-BD',
    compact: 'long',
    filler: 'কম নামি তার রেখা মনে সাদর ',
    scale: 1.08,
  },
} as const
