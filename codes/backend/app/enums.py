"""The closed lists of the app, each defined here once. `make enums` writes them to the frontend."""

from __future__ import annotations

from enum import StrEnum


class Lang(StrEnum):
    """a language of the pages"""

    EN = "en"
    BN = "bn"


class PageName(StrEnum):
    """an answer of the API that a page is built from"""

    SITE = "site"
    RESULTS = "results"
    HOW = "how"
    GUIDE = "guide"
    LANG = "lang"
    ACTIVITY = "activity"
    HOST = "host"
    TECH = "tech"
    GROWTH = "growth"
    PAST = "past"


class Status(StrEnum):
    """how a check came out"""

    PASS = "pass"  # noqa: S105
    PARTIAL = "partial"
    FAIL = "fail"
    MISSING = "missing"
    NA = "na"


class Tone(StrEnum):
    """a colour a settings file may name"""

    RED = "red"
    AMBER = "amber"
    BLUE = "blue"
    GREEN = "green"
    GREY = "grey"


class RepoState(StrEnum):
    """where the reading of a repo stands"""

    READY = "ready"
    WAITING = "waiting"
    FAILED = "failed"


class TechKind(StrEnum):
    """what a technology does in a repo"""

    FRAMEWORK = "framework"
    LIBRARY = "library"
    DATA = "data"
    SCIENCE = "science"
    DELIVERY = "delivery"
    TESTS = "tests"
    QUALITY = "quality"


class SearchGroup(StrEnum):
    """what a line of the search index is"""

    LEARNERS = "learners"
    MODULES = "modules"
    PROJECTS = "projects"
    INSTRUCTIONS = "instructions"
    RULES = "rules"
    STEPS = "steps"
    ITEMS = "items"
    STACKS = "stacks"
    TERMS = "terms"
    DOCUMENTS = "documents"
    FILES = "files"
    ADDRESSES = "addresses"
    SETTINGS = "settings"


class ProofKind(StrEnum):
    """how a tool shows in a repo, the surest first"""

    SIGNED = "signed"
    LOG = "log"
    SETUP = "setup"
    FILES = "files"
    CREDIT = "credit"
    NAMED = "named"
    HINT = "hint"


class ToolKind(StrEnum):
    """what a tool is: one that writes code, or a method such tools follow"""

    ASSISTANT = "assistant"
    METHOD = "method"


class ModelSource(StrEnum):
    """where a model's name was found, the surest first"""

    SIGNED = "signed"
    LOG = "log"
    SETUP = "setup"
    MENTION = "mention"


class Strength(StrEnum):
    """how much one find is worth, the most first"""

    SURE = "sure"
    LIKELY = "likely"
    HINT = "hint"


class SampleKind(StrEnum):
    """what a sample of a find is"""

    COMMIT = "commit"
    FILE = "file"
    BRANCH = "branch"


class LogEvent(StrEnum):
    """what an entry in a log of the work with AI tells of: a person's part first, then the tool's"""

    PROMPT = "prompt"
    ANSWER = "answer"
    APPROVAL = "approval"
    SENT_BACK = "sent_back"
    STEP = "step"
    QUESTION = "question"
    HELPER = "helper"
    PAPER = "paper"
    CHECK = "check"
    STAGE = "stage"
    OTHER = "other"


class StageState(StrEnum):
    """how far a stage of a method is"""

    DONE = "done"
    DOING = "doing"
    WAITING = "waiting"
    OPEN = "open"
    SKIPPED = "skipped"


class StagePhase(StrEnum):
    """the part of a method a stage belongs to, in the order they come"""

    START = "start"
    IDEATION = "ideation"
    INCEPTION = "inception"
    CONSTRUCTION = "construction"
    OPERATION = "operation"
    OTHER = "other"


class ClaimKind(StrEnum):
    """what a document says is in the repo"""

    LINK = "link"
    PATH = "path"
    COMMAND = "command"


class RepoPart(StrEnum):
    """something to look at in one repo, read from its copy"""

    REFS = "refs"
    TREE = "tree"
    LATEST = "latest"
    TEXT = "text"
    COMMITS = "commits"
    COMMIT = "commit"
    COMPARE = "compare"
    GRAPH = "graph"
    BLAME = "blame"
    SEARCH = "search"
    WORK = "work"
    ORIGINS = "origins"


class FileKind(StrEnum):
    """what a file is for"""

    CODE = "code"
    TEST = "test"
    CONFIG = "config"
    DOCS = "docs"
    OTHER = "other"


class CommitKind(StrEnum):
    """the kind a commit message starts with, in the order the charts draw them: neighbours differ for every eye"""

    FEAT = "feat"
    TEST = "test"
    CHORE = "chore"
    DOCS = "docs"
    FIX = "fix"
    REFACTOR = "refactor"
    OTHER = "other"


class CommitSize(StrEnum):
    """how many lines a commit changed, the fewest first"""

    TINY = "tiny"
    SMALL = "small"
    MEDIUM = "medium"
    LARGE = "large"
    HUGE = "huge"


class Habit(StrEnum):
    """something good a commit does"""

    TYPED = "typed"
    SMALL = "small"
    TESTED = "tested"
    WRITTEN = "written"


class Milestone(StrEnum):
    """something that can stand in a repo for the first time"""

    README = "readme"
    AIDLC = "aidlc"
    CODE = "code"
    TEST = "test"
    API = "api"
    LINTER = "linter"
    DOCKER = "docker"
    CI = "ci"


class GrowthSign(StrEnum):
    """something measured about how a repo grew: a part of a whole"""

    STEPS = "steps"
    SMALL = "small"
    DAYS = "days"
    DOCS = "docs"
    TESTS = "tests"
    KEPT = "kept"


class SitePart(StrEnum):
    """a part of the site that can be down on its own"""

    FILES = "files"
    PAGES = "pages"
    HISTORY = "history"
    CODE_HOST = "code_host"
    STORE = "store"
    LOG = "log"
    DISK = "disk"
    GIT = "git"


class RunResult(StrEnum):
    """how a run of a workflow came out"""

    PASSED = "passed"
    FAILED = "failed"
    STOPPED = "stopped"
    RUNNING = "running"


class HostSays(StrEnum):
    """what came of asking the code host about a run"""

    READY = "ready"
    SIGN_IN = "sign_in"
    LIMIT = "limit"
    MISSING = "missing"
    SILENT = "silent"


class CardTrouble(StrEnum):
    """what kept a card of a page from being shown"""

    OFFLINE = "offline"
    SILENT = "silent"
    SERVER = "server"
    ABSENT = "absent"
    GARBLED = "garbled"
    CODE = "code"
    DRAWING = "drawing"


class PageFault(StrEnum):
    """where in a reader's browser something broke that the server's log is told of"""

    CARD = "card"
    QUESTION = "question"
    SCRIPT = "script"
    PROMISE = "promise"


class LogMark(StrEnum):
    """what a line of a job's log is"""

    PLAIN = "plain"
    GROUP = "group"
    COMMAND = "command"
    NOTICE = "notice"
    WARNING = "warning"
    ERROR = "error"


class FindingLevel(StrEnum):
    """how bad a code scanner says a thing it found is, the worst first"""

    ERROR = "error"
    WARNING = "warning"
    NOTE = "note"


class ApiPart(StrEnum):
    """a group of addresses of the API, in the order its page lists them"""

    PAGES = "pages"
    REPOS = "repos"
    RUNS = "runs"
    REPORTS = "reports"
    TRAINER = "trainer"
    UPKEEP = "upkeep"


class ApiCase(StrEnum):
    """one way an address of the API can answer: as asked, at an edge, or not at all"""

    READY = "ready"
    SPARE = "spare"
    STARTED = "started"
    NOTED = "noted"
    SAME = "same"
    BANGLA = "bangla"
    EMPTY = "empty"
    PAST_END = "past_end"
    WAITING = "waiting"
    OLD = "old"
    FAULTY = "faulty"
    LIMIT = "limit"
    SIGN_IN = "sign_in"
    GONE = "gone"
    OFF = "off"
    WRONG_HOST = "wrong_host"
    STRANGER = "stranger"
    HIDDEN = "hidden"
    LOCKED = "locked"
    UNKNOWN = "unknown"
    BUSY = "busy"
    LONG = "long"
    VALUE = "value"
    FILTER = "filter"
    NEEDED = "needed"
    BODY = "body"
    OFTEN = "often"
    BROKE = "broke"
    DOWN = "down"


class CollectionName(StrEnum):
    """a file that takes the API into another tool"""

    POSTMAN = "postman"
    POSTMAN_HERE = "postman-here"
    POSTMAN_SERVER = "postman-server"
    INSOMNIA = "insomnia"
    BRUNO = "bruno"
    HTTP = "http"
    OPENAPI_JSON = "openapi-json"
    OPENAPI_YAML = "openapi-yaml"


class ReportName(StrEnum):
    """a report: what one row of it is"""

    LEARNERS = "learners"
    CHECKS = "checks"
    COMMITS = "commits"
    DAYS = "days"
    LANGUAGES = "languages"
    TOOLS = "tools"
    TECH = "tech"
    REPOS = "repos"
    RUNS = "runs"
    AI = "ai"
    MODELS = "models"
    PARTS = "parts"
    CLAIMS = "claims"


class DigestName(StrEnum):
    """a drawn report: the whole group for those who lead it, or one person for that person"""

    GROUP = "group"
    STUDENT = "student"


class Picture(StrEnum):
    """how a part of a drawn report is drawn"""

    SCALE = "scale"
    STEPS = "steps"
    FACTS = "facts"
    STAIRS = "stairs"
    GRID = "grid"
    DIALS = "dials"
    COLUMNS = "columns"
    HOLDERS = "holders"
    FIXES = "fixes"
    TILES = "tiles"


class ColumnKind(StrEnum):
    """what a column of a report holds, which decides how it is written, filtered and sorted"""

    TEXT = "text"
    CHOICE = "choice"
    NUMBER = "number"
    PERCENT = "percent"
    DAY = "day"
    MOMENT = "moment"
    PERIOD = "period"


class Period(StrEnum):
    """a stretch of time the rows of a report are added up by"""

    DAY = "by_day"
    WEEK = "by_week"
    MONTH = "by_month"


class ColumnTotal(StrEnum):
    """what stands under a column of numbers"""

    NONE = "none"
    SUM = "sum"
    MEAN = "mean"


class ExportFormat(StrEnum):
    """a file a report can be saved as"""

    XLSX = "xlsx"
    PDF = "pdf"
    MD = "md"
    CSV = "csv"
    JSON = "json"
    HTML = "html"
    DOCX = "docx"
    TSV = "tsv"
    YAML = "yaml"


class DocumentName(StrEnum):
    """what can be saved from the results and the question paper"""

    RESULTS = "results"
    QUESTIONS = "questions"
    INSTRUCTIONS = "instructions"


class DocumentFormat(StrEnum):
    """a file one of these can be saved as"""

    PDF = "pdf"
    DOCX = "docx"
    XLSX = "xlsx"
    HTML = "html"
    MD = "md"
    TXT = "txt"


class Missing(StrEnum):
    """what the overall average does with a module somebody did not hand in"""

    OUT = "out"
    ZERO = "zero"


class LogLevel(StrEnum):
    """from how bad on something is written to the server's log"""

    DEBUG = "debug"
    INFO = "info"
    WARNING = "warning"
    ERROR = "error"


class LogForm(StrEnum):
    """how a line of the server's log is written"""

    TEXT = "text"
    JSON = "json"


class LogOutcome(StrEnum):
    """how what a line of the server's log tells of ended"""

    FINE = "ok"
    REFUSED = "refused"
    DEGRADED = "degraded"
    FAILED = "failed"


class LogChannel(StrEnum):
    """where the server's log goes: one of these, or several at once"""

    STDERR = "stderr"
    FILE = "file"
    SYSLOG = "syslog"
    OFF = "off"


class FaultKind(StrEnum):
    """what is wrong with a file of the repo; `fault.<value>` says it"""

    LINE = "line"
    OPEN = "open"
    SHAPE = "shape"
    ENTRY = "entry"


class Instead(StrEnum):
    """what is used in place of what is wrong in a file; `fault.<value>` says it"""

    LAST = "last"
    LEFT = "left"
    MARKED = "marked"


class CacheStore(StrEnum):
    """where the site keeps what it made or was told, so a restart need not ask again"""

    FILE = "file"
    SQLITE = "sqlite"
    REDIS = "redis"
    MEMORY = "memory"


class DockFigure(StrEnum):
    """a fact the bar at the foot of the window can show"""

    CHECKED = "checked"
    NEXT = "next"
    RUNNING = "running"
    LEARNERS = "learners"


class Veil(StrEnum):
    """what can tell who a person is, and can be hidden on the pages"""

    PERSON = "person"
    BRANCH = "branch"
    COMMIT = "commit"
    DATE = "date"


class PageSize(StrEnum):
    """how many rows of a report come at once"""

    FEW = "10"
    SOME = "25"
    MANY = "50"
    MOST = "100"


class HttpMethod(StrEnum):
    """how an address of the API is asked"""

    GET = "GET"
    POST = "POST"


class ParamPlace(StrEnum):
    """where an address takes a value"""

    PATH = "path"
    QUERY = "query"
    HEADER = "header"


class HostKind(StrEnum):
    """an API of a code host that the app can read"""

    GITHUB = "github"
    GITLAB = "gitlab"


class HostLink(StrEnum):
    """a page of the code host that the site links to"""

    REPO = "repo"
    COMMIT = "commit"
    FILE = "file"
    FOLDER = "folder"
    PULL = "pull"
    RUN = "run"


class PartShare(StrEnum):
    """what a check that passed in part earns"""

    RATIO = "ratio"
    HALF = "half"
    NONE = "none"


class RuleKey(StrEnum):
    """a list of the guide's rules"""

    MUST = "must"
    MUST_NOT = "must_not"
    SHOULD = "should"
    SHOULD_NOT = "should_not"
    GOOD = "good"
    YOURS = "yours"


class UseKind(StrEnum):
    """what a repo is worked on with"""

    ASSISTANT = "assistant"
    METHOD = "method"
    MODEL = "model"
    LANGUAGE = "language"


class SettingLayer(StrEnum):
    """where a setting is written, the one that wins first"""

    LEARNER = "learner"
    MODULE = "module"
    REPO = "repo"
    CONF = "conf"


class TrainerDoor(StrEnum):
    """how the trainer's part of the site is reached"""

    OPEN = "open"
    KEY = "key"
    OFF = "off"


class ShiftCause(StrEnum):
    """what is known to have changed between two checks that gave other marks"""

    FIRST = "first"
    PUSH = "push"
    PLACE = "place"
    MARKING = "marking"
    CHECKER = "checker"
    AGAIN = "again"


class AlertWay(StrEnum):
    """how an alert goes out"""

    CHAT = "chat"
    MAIL = "mail"


class AlertKind(StrEnum):
    """what an alert is about"""

    RUN = "run"
    FALL = "fall"
    DEADLINE = "deadline"


SHARED: tuple[type[StrEnum], ...] = (
    HttpMethod,
    ParamPlace,
    HostKind,
    HostLink,
    PartShare,
    RuleKey,
    UseKind,
    SettingLayer,
    Lang,
    PageName,
    Status,
    Tone,
    RepoState,
    ProofKind,
    TechKind,
    SearchGroup,
    ToolKind,
    ModelSource,
    Strength,
    SampleKind,
    LogEvent,
    StageState,
    StagePhase,
    ClaimKind,
    RepoPart,
    FileKind,
    CommitKind,
    CommitSize,
    Habit,
    Milestone,
    GrowthSign,
    SitePart,
    RunResult,
    HostSays,
    CardTrouble,
    PageFault,
    FindingLevel,
    LogMark,
    ApiPart,
    ApiCase,
    CollectionName,
    ReportName,
    DigestName,
    Picture,
    ColumnKind,
    ColumnTotal,
    Period,
    ExportFormat,
    DocumentName,
    DocumentFormat,
    Missing,
    PageSize,
    DockFigure,
    Veil,
    TrainerDoor,
    AlertWay,
    AlertKind,
    ShiftCause,
)
