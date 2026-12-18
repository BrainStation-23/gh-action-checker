# GitHub Action Checker · Architecture and journey

How the checker is built, how its files fit together, and what happens from the day a module is created to the
moment a learner sees their result. For setup steps, see [README.md](README.md).

## Contents

1. [Design principles](#1-design-principles)
2. [System context](#2-system-context)
3. [Components](#3-components)
4. [Project structure](#4-project-structure)
5. [The full cycle](#5-the-full-cycle)
6. [Inside one run](#6-inside-one-run)
7. [Data flow and file formats](#7-data-flow-and-file-formats)
8. [Settings resolution](#8-settings-resolution)
9. [Results and scoring](#9-results-and-scoring)
10. [Security architecture](#10-security-architecture)
11. [Extension points](#11-extension-points)

---

## 1. Design principles

| Principle | What it means here |
|---|---|
| **No server** | Everything runs on GitHub-hosted runners, triggered by GitHub Actions. State lives in git. |
| **Nothing in learner repos** | The checker clones learner repos read-only; learners add no workflow, token or file for it. |
| **Configuration over code** | Every limit is a setting (`config/settings.conf`); every stack is data (`config/stacks.yml`); every mark and category is data (`config/scoring.yml`); every module is a folder. |
| **One result per check** | Each check writes one small JSON file. The scoreboard is built only from those files. |
| **Untrusted code stays powerless** | Jobs that run learner code have a read-only token and no secrets. Only the scoreboard job writes, and it runs no learner code. |
| **Fail loudly, keep going** | A broken learner entry is reported on the scoreboard; the other learners still run. |

---

## 2. System context

```mermaid
flowchart TB
  trainer(["Trainer / admin"])
  learner(["Learner"])

  subgraph github["GitHub"]
    checker["Checker repo (public)<br/>modules · config · scripts · workflows"]
    actions["GitHub Actions runners<br/>Ubuntu, macOS for iOS"]
    lrepos["Learner repos (public)"]
  end

  subgraph outside["Outside services"]
    registries["Container registries<br/>MegaLinter, Gitleaks, Trivy, Semgrep images"]
    sonar["SonarCloud<br/>(optional)"]
    avatars["GitHub avatars<br/>repo owners' pictures"]
  end

  trainer -->|"creates modules, lists learners,<br/>reads scoreboards (browser)"| checker
  learner -->|"pushes code and documents"| lrepos
  checker -->|"workflow definitions,<br/>settings, learner list"| actions
  actions -->|"clone read-only"| lrepos
  actions -->|"pull tool images"| registries
  actions -->|"scan, read quality gate<br/>(token only in this job)"| sonar
  actions -->|"commit scoreboards"| checker
  learner -->|"reads own result"| checker
  checker -.->|"pages load owner pictures<br/>in the reader's browser"| avatars
```

---

## 3. Components

### Workflows and scripts

```mermaid
flowchart LR
  subgraph wf[".github/workflows"]
    CA["check-all.yml<br/>plan → scan, test, codeql, sonar → scoreboard"]
    NM["new-module.yml<br/>form → new module folder"]
    SD["site.yml<br/>docs and guide changed → site data"]
  end
  TC[".github/actions/toolchain<br/>installs language runtimes"]

  subgraph sc["scripts/"]
    CFG["config.py<br/>settings layers"]
    SUB["submissions.py<br/>modules, learners, stacks"]
    MAT["matrix.py<br/>learners → job lists"]
    STA["state.py<br/>saved results, fingerprints"]
    CHK["checks.py<br/>one check, one learner"]
    TST["test_check.py + test_report.py<br/>tests per part, counts"]
    SCN["scan_tools.py<br/>lint per linter, security per tool"]
    REP["report.py<br/>one report per learner"]
    AID["aidlc_check.py<br/>AI-DLC, BMAD, docs, ignore files"]
    DOC["docker_check.py"]
    ARC["architecture_check.py<br/>design vs code, project runs"]
    COV["coverage.py"]
    SON["sonar.py"]
    SCO["scoreboard.py"]
    NEW["new_module.py"]
    SIT["site_data.py<br/>site.js for docs/"]
    RUL["rules.py<br/>config/rules.yml"]
    SUM["summary.py<br/>report pages, home page,<br/>learner pages, shared combo + tables"]
    SRV["serve.py<br/>local pages + Sync button"]
  end

  CA --> MAT
  CA --> CHK
  CA --> SCO
  CA --> TC
  NM --> NEW
  SD --> SIT
  SCO --> SIT
  MAT --> SUB
  CHK --> SUB
  SCO --> SUB
  NEW --> SUB
  SUB --> CFG
  MAT --> STA
  SCO --> STA
  SCO --> REP
  CHK --> TST
  CHK --> SCN
  TST --> COV
  CHK --> AID
  CHK --> DOC
  CHK --> ARC
  CHK --> SON
  SON --> COV
  CA --> SUM
  SRV --> SCO
  SRV --> SUM
  SRV --> SIT
  MAT --> RUL
  CHK --> RUL
```

| Component | Responsibility | Reads | Writes |
|---|---|---|---|
| `check-all.yml` | Orchestrates a run: triggers, jobs, permissions, artifacts | everything below | scoreboards (through `scoreboard.py`) |
| `new-module.yml` | Creates a module from a browser form | `modules/_template/` | `modules/<key>/`, one commit |
| `site.yml` | Rebuilds the site's data when a file it shows changes (guide, briefs, README, submission format...); checks nobody | `config/guide.yml`, each module's `guide.yml`, `config/site/`, the markdown files | `docs/data/site.js`, each `problem-statements.md`, one commit |
| `toolchain` action | Installs only the runtimes a learner's stacks need | versions from `matrix.py` | the runner |
| `config.py` | Merges the four settings layers; rejects unknown keys | `config/settings.conf`, repo Variables, env | nothing |
| `submissions.py` | Reads modules and learner entries (with `sources:` and `recheck:`), validates them, resolves stacks | `modules/*/module.yml`, `submissions.yml`, `config/stacks.yml` | nothing |
| `rules.py` | Reads the rules not tied to one stack: AI-DLC items per track, diagram kinds, default layers, skipped folders, toolchains, lint image pairs, security exit codes | `config/rules.yml` | nothing |
| `matrix.py` | Turns learners into job lists; leaves out learners with no new commit and no rule change | `submissions.py`, `state.py` | `GITHUB_OUTPUT` (jobs, `fresh`, `state`) |
| `state.py` | Fingerprint of everything that decides a result; latest remote commit by `git ls-remote`; saved results | `modules/*/results/` | `modules/*/results/<id>.json` |
| `checks.py` | Runs one check for one learner; also the deadline, setting and image helpers | the cloned repo in `work/` | `results/<id>/<check>.json` with items |
| `test_check.py` | Installs and tests every part, even after another failed; counts, coverage, time per part | `work/`, `config/stacks.yml` | items for the test result |
| `test_report.py` | Reads passed, failed and skipped tests from each stack's output, or JUnit XML | test output | counts |
| `scan_tools.py` | MegaLinter (flavour per stack, result per linter), Gitleaks, Trivy, Semgrep (result per tool) | `work/` | items for lint and security |
| `report.py` | Writes one detailed report per learner | results | `modules/*/reports/<id>.md` |
| `scoring.py` | Marks per item, categories, partial share, total, percent, band and passed or not | results, `config/scoring.yml`, module `scoring:` | marks and a summary per learner |
| `site_data.py` | Writes each module's rows for the site and joins them with the scoring rules, glossary, steps and guide into one script; keeps the old time stamp when nothing changed, so a quiet run commits nothing; runs by hand too | scoreboard rows, `config/scoring.yml`, `config/guide.yml`, `config/site/`, module `guide.yml` | `modules/*/site.json`, `docs/data/site.js` |
| `report_look.py`, `report_combo.py`, `report_home_filter.py`, `report_tools.py` | Shared look of the report pages: fonts, avatars (the repo owner's GitHub picture, initials when there is none), the searchable multi-select dropdowns (`docs/assets/js/combo.js`, `css/combo.css`), data tables with export (`js/datatable.js`, `css/datatable.css`, Excel through `js/paper/xlsx.js`), glass icon tiles and the frosted top bar (`css/tiles.css`, icons from `js/icons.js`) and the Sync button (`js/sync.js`), all inlined; filter bars | `docs/assets/` | nothing |
| `serve.py` | Local server for the pages; its `/api/sync` pulls the saved results (fast-forward only) and reruns `scoreboard.py`, `summary.py` and `site_data.py`, one sync at a time | the repo folder | loopback only: host, origin and a page header checked; dot-files refused |
| `summary.py` | Writes the trainer's report and the learner pages; a broken or missing file is reported on its own line and the exit code says so | `modules/*/site.json` | `index.html` (home: every module and learner), `trainer-reports/<key>/REPORT.md`, `REPORT.html`, `learner.html`, `learners/<id>.md`, `learners/<id>.json`, `learners/index.json` |
| `report_html.py`, `report_tools.py`, `report_learner.py`, `report_look.py` | The report page, its filters and exports, the learner page and its JSON, and the look they share. The learner page is one file for every learner: its script reads `?id=`, checks the id, fetches `learners/<id>.json`, checks its fields and draws it; the report's cards fetch the same file when opened. Learner text is only ever set as text. The pages' scripts live in `scripts/web/learner/` and are joined into each page, so the pages need no outside script | `site.json`, `scripts/web/` | the pages above |
| `docs/` | The site (results, how it works, candidate guide): static HTML, CSS and classic scripts, no build step, no outside script; works from disk too | `docs/data/site.js` | the pages GitHub Pages serves |
| `aidlc_check.py` | Documents: AI-DLC files, template lines, BMAD, diagrams, stories, README, ignore files, OpenAPI | `work/aidlc-docs/`, `work/README.md` | a report |
| `docker_check.py` | Compose and Dockerfile validity, build, optional start and URL check | `work/` | a report |
| `architecture_check.py` | Architecture and implementation, in the test job: design headings and diagrams, every part present and named in the design, layers per stack (`layers:` in `config/stacks.yml`, else the back-end default in `config/rules.yml`), OpenAPI; then starts the project (compose, else each part's `run` on `$PORT`, or `build` for web and mobile) and calls it | `work/`, `config/stacks.yml` | items for the architecture result |
| `coverage.py` | Finds and reads coverage reports (lcov, Cobertura, JaCoCo, Clover, OpenCover, Go) | `work/` | a percentage |
| `sonar.py` | Optional SonarCloud project, scan and quality gate | `work/`, coverage files | a report |
| `scoreboard.py` | Merges new and saved results; builds the scoreboards with a checks overview and results by stack | `results/`, `modules/*/results/`, `submissions.py` | `SCOREBOARD.md`, `modules/*/SCOREBOARD.md`, `scoreboard.csv`, reports, saved results |
| `new_module.py` | Copies the template into a new module | `modules/_template/` | `modules/<key>/` |

### Check tools

| Check | Runs | Inside |
|---|---|---|
| AI-DLC, BMAD, docs | `aidlc_check.py` | the runner (Python) |
| Lint | MegaLinter | Docker container |
| Unit tests | the stack's own command | the runner, with the toolchain |
| Architecture and implementation | `architecture_check.py`: the compose stack, or each part's `run` / `build` command | the test job's runner, after the unit tests |
| Security | Gitleaks, Trivy, Semgrep | Docker containers |
| Docker | `docker compose`, `docker build` | the runner's Docker |
| Code quality | CodeQL (GitHub action), lizard, jscpd | the runner |
| SonarCloud | SonarScanner CLI | Docker container |

---

## 4. Project structure

```
gh-action-checker/
├── README.md                         setup and daily use
├── ARCHITECTURE.md                   this document
├── SECURITY.md                       secrets, workflow controls, leak response
├── SUBMISSION-FORMAT.md              learner entry fields, permitted stack names, examples
├── SCOREBOARD.md                     index of every module (written by the bot)
│
├── modules/                          one folder per module (week or block)
│   ├── _template/                    copied for a new module
│   └── hr/
│       ├── module.yml                title, week, active, project sets, module settings
│       ├── projects/
│       │   ├── project-1/brief.md    project 1 brief
│       │   ├── project-2/brief.md    project 2 brief
│       │   └── project-3/brief.md    project 3 brief
│       ├── problem-statements.md     the question paper as markdown, written from guide.yml
│       ├── guide.yml                 the stories for the candidate guide (no level, no stack)
│       ├── submissions.yml           the learners of this module
│       ├── SCOREBOARD.md             results (bot)
│       ├── scoreboard.csv            results for a spreadsheet (bot)
│       └── site.json                 this module's rows for the results site (bot)
│
├── docs/                             the results site (GitHub Pages, folder /docs)
│   ├── index.html                    results page
│   ├── how-it-works.html             visual map of a run
│   ├── guide.html                    candidate guide
│   ├── paper.html                    question paper with PDF, Excel, text and Markdown downloads
│   ├── read.html                     reader for the repo's markdown files (briefs, submission format, guides)
│   ├── data/site.js                  results, scoring, glossary, steps and guide in one script (bot)
│   └── assets/                       css/ (base.css shared, one file per page), js/ (icons.js, site.js, dom.js and
│                                     glossary.js shared, results/ modules, how-it-works.js, guide.js, markdown.js, diagram.js, read.js)
│
├── config/
│   ├── settings.conf                 every rule and its default (public, no secrets)
│   ├── stacks.yml                    per stack: aliases, toolchain, install, test, CodeQL language, runner
│   ├── scoring.yml                   items, marks, categories (must, should, good), partial, bands
│   ├── guide.yml                     candidate guide: the path, dos and don'ts for every module, links
│   └── site/                         glossary.json and how-it-works.json for the site
│
├── scripts/                          the checker's logic (Python, standard library + PyYAML)
│
├── .github/
│   ├── workflows/check-all.yml       the checking pipeline
│   ├── workflows/new-module.yml      module creation from the browser
│   ├── workflows/site.yml            site data after a docs or guide change
│   └── actions/toolchain/            composite action for language runtimes
│
├── starter/                          what learners copy into their own repo
│   ├── README.md                     project README template
│   ├── GUIDE.md                      deliverables, BMAD and AI-DLC, how it is checked
│   ├── ENGINEERING-RULES.md          common and per-stack engineering rules
│   ├── SUBMISSION.md                 the form the learner fills in and sends
│   ├── aidlc-docs/                   document templates (requirements, stories, design, tests)
│   ├── .aidlc/aidlc-rules/           AWS AI-DLC rules
│   ├── .gitignore                    ignore list for every stack
│   └── Makefile.example              optional custom install and test commands
│
└── .aidlc/aidlc-rules/               AWS AI-DLC rules for work on the checker itself
```

### Anatomy of a learner repo (what the checker expects)

```
learner-repo/
├── README.md                         filled in: setup, usage, tests, API docs
├── SUBMISSION.md                     name, repo, project, track, stack
├── _bmad/                            BMAD install (committed)
├── aidlc-docs/
│   ├── aidlc-state.md · audit.md
│   ├── inception/
│   │   ├── requirements/             requirements, questions, BRD, PRD, SRS   ← BMAD
│   │   ├── user-stories/             personas, epics, stories                 ← BMAD
│   │   ├── plans/                    execution plan                           ← AI-DLC
│   │   └── application-design/       architecture + diagrams, data model + ERD ← AI-DLC
│   └── construction/                 unit notes, build-and-test summary       ← AI-DLC
├── docs/api/openapi.yaml             backend API contract
├── src/ … tests/ …                   the code, in any stack
├── compose.yml / Dockerfile          optional
└── .env.example                      never .env
```

---

## 5. The full cycle

### End to end, one module

```mermaid
sequenceDiagram
  autonumber
  actor Trainer
  participant Checker as Checker repo
  participant Actions as GitHub Actions
  actor Learner
  participant LRepo as Learner repo

  Trainer->>Actions: new-module (key, title, week)
  Actions->>Checker: commit modules/<key>/
  Trainer->>Checker: write briefs, problem statements, deadline
  Trainer-->>Learner: starter/ + brief
  Learner->>LRepo: create public repo, copy starter, install BMAD
  Learner->>LRepo: start with AI-DLC ("Using AI-DLC, ...")
  Learner->>LRepo: BMAD inside AI-DLC: requirement analysis, BRD, PRD, SRS, stories
  Learner->>LRepo: AI-DLC: plan, design, ERD, code, tests
  Learner->>LRepo: fill in SUBMISSION.md
  Learner-->>Trainer: repo link
  Trainer->>Checker: copy its YAML block into submissions.yml
  Checker->>Actions: push triggers check-all
  Actions->>LRepo: clone, rewind to last commit before deadline
  Actions->>Actions: run every check
  Actions->>Checker: commit scoreboards
  Learner->>Checker: read own row and reasons
  Learner->>LRepo: fix and push (before the deadline)
  Note over Actions: daily run re-checks active modules
  Trainer->>Checker: final scoreboard after the deadline
```

### Trainer journey

```mermaid
flowchart LR
  A([New module week]) --> B[Run new-module]
  B --> C[Write briefs and<br/>problem statements]
  C --> D[Set deadline and<br/>module limits]
  D --> E[Share starter and briefs]
  E --> F[Add learners as<br/>repo links arrive]
  F --> G[Watch scoreboard<br/>during the session]
  G --> H{Deadline passed?}
  H -- no --> G
  H -- yes --> I[Final run and review]
  I --> J([Deactivate module,<br/>next week])
```

### Learner journey

```mermaid
flowchart TB
  A([Get brief and starter]) --> B[Create public repo,<br/>copy starter]
  B --> C[Install BMAD,<br/>start with AI-DLC]
  C --> D[AI-DLC requirement and story stages,<br/>documents by BMAD agents<br/>analysis · BRD · PRD · SRS · stories]
  D --> E[AI-DLC technical stages<br/>plan · architecture · ERD]
  E --> F[Build and test<br/>validation and edge cases]
  F --> G[README · OpenAPI · lint · audit]
  G --> H[Push]
  H --> I{Scoreboard all green?}
  I -- no --> J[Read the reason<br/>in the details section]
  J --> F
  I -- yes --> K([Done before the deadline])
```

### Module lifecycle

```mermaid
stateDiagram-v2
  [*] --> Created: new-module
  Created --> Active: briefs and learners added
  Active --> Active: daily run, every change re-checked
  Active --> Inactive: next module created (deactivate others)
  Inactive --> Active: active true again
  Inactive --> [*]: scoreboard kept in git
```

---

## 6. Inside one run

### Triggers

| Trigger | When | Scope |
|---|---|---|
| Run workflow | By hand from the Actions tab | `module` and `only` narrow it; `force` checks everyone again |
| Schedule | Daily, 18:00 UTC | Every active module |
| Push | A change under `modules/` or `config/` on `main` | Every active module |

Only one run at a time: a new run waits until the one in progress ends (GitHub keeps only the newest waiting run).

### Incremental runs

```mermaid
flowchart TB
  A["learner entry"] --> F["fingerprint = entry (not recheck) + settings +<br/>SonarCloud on/off + checker scripts,<br/>stacks and rules files, workflow"]
  A --> R{"recheck: set and<br/>not run yet?"}
  R -- yes --> RT["targeted run: only learners with recheck,<br/>only their checks; the rest stay as saved"]
  A --> H["git ls-remote: latest commit<br/>of the branch (no clone)"]
  F --> C{"same fingerprint and commit<br/>as modules/key/results/id.json?"}
  H --> C
  C -- "yes, and no force / only" --> K["no jobs; the scoreboard<br/>reuses the saved results"]
  C -- no --> J["jobs check out that exact commit"]
  J --> S["scoreboard saves the new results<br/>(only when every check finished)"]
```

A learner whose job did not finish (⚠️) is not saved, so the next run checks them again. Changing a setting, a stack
or any checker script changes every affected fingerprint, so everyone it touches is checked again.

A learner's `sources:` (other repos or branches) are read the same way: a new commit in any of them counts. A
`recheck:` list not yet run makes a targeted run: `matrix.py` gives only those learners jobs, each job's `RUN_CHECKS`
skips the other checks, and `scoreboard.py` lays the new results over the saved ones. The saved commit and
fingerprint stay as they were, so a learner with a new commit still gets a full check in the next full run.
`recheck` is left out of the fingerprint.

### Job graph

```mermaid
flowchart TB
  P["plan<br/>5 min · read-only"] -->|scan list| S["scan · one per learner<br/>45 min · read-only"]
  P -->|test list| T["test · one per learner<br/>60 min · tests, then architecture and run · macOS for iOS"]
  P -->|codeql list| Q["codeql · one per learner and language<br/>60 min · read-only"]
  P -->|sonar list| N["sonar · one per learner<br/>45 min · token only here"]
  T -->|coverage files| N
  S --> B["scoreboard<br/>10 min · contents: write"]
  T --> B
  Q --> B
  N --> B
```

At most 10 jobs of each type run together (5 for SonarCloud), within GitHub's limit of 20 concurrent jobs
(5 on macOS) for a free organisation.

### Steps of a per-learner job

```mermaid
flowchart LR
  A["Check out the checker"] --> B["Check out the learner's exact commit<br/>into work/ (read-only; full history<br/>only for scan)"]
  B --> C["Rewind to the last commit<br/>before SUBMISSION_DEADLINE"]
  C --> D["Install tools; restore the learner's<br/>package cache; pull images in the background"]
  D --> E["Run the job's checks, quick ones first;<br/>each step continues on failure"]
  E --> F["Write results/&lt;id&gt;/&lt;check&gt;.json"]
  F --> G["Upload artifact<br/>results-&lt;job&gt;-&lt;id&gt;"]
```

| Job | Checks it runs | Artifacts |
|---|---|---|
| scan | AI-DLC + BMAD + docs, lint, security, Docker, complexity, duplication | `results-scan-<id>`, `lint-report-<id>` |
| test | unit tests per part, counts and coverage | `results-test-<id>`, `coverage-<id>`; package cache saved |
| codeql | CodeQL for one language | `results-codeql-<id>-<language>` |
| sonar | SonarCloud scan and gate | `results-sonar-<id>` |
| scoreboard | merges every `results-*` artifact with the saved results | commits scoreboards, reports and saved results |

---

## 7. Data flow and file formats

```mermaid
flowchart LR
  A["modules/*/module.yml<br/>modules/*/submissions.yml"] --> B["submissions.py<br/>validated entries"]
  C["config/settings.conf<br/>+ Variables + env"] --> B
  D["config/stacks.yml"] --> B
  B --> E["matrix.py<br/>JSON job lists"]
  E --> F["per-learner jobs"]
  F --> G["results/&lt;id&gt;/&lt;check&gt;.json"]
  G --> H["artifacts results-*"]
  H --> I["scoreboard.py"]
  B --> I
  K["modules/&lt;key&gt;/results/&lt;id&gt;.json<br/>saved results"] --> I
  I --> K
  I --> J["modules/&lt;key&gt;/SCOREBOARD.md, scoreboard.csv<br/>modules/&lt;key&gt;/reports/&lt;id&gt;.md<br/>SCOREBOARD.md"]
  I --> S["modules/&lt;key&gt;/site.json<br/>docs/data/site.js"]
  S --> P["docs/index.html, how-it-works.html, guide.html, paper.html<br/>on GitHub Pages"]
  S --> T["summary.py"]
  T --> R["trainer-reports/&lt;key&gt;/REPORT.html, learner.html<br/>learners/&lt;id&gt;.json (not in git)"]
```

| File | Format | Example |
|---|---|---|
| Learner id | `<module>--<slug of name>`; a non-English name adds a short stable hash | `hr--learner-one`, `hr--learner-98986f17` |
| Result file | `results/<id>/<check>.json` | `{"status": "partial", "detail": "1/2 part(s) passed, …", "commit": "a1b2c3d", "items": [...]}` |
| Result item | one per part, linter or tool | `{"name": "vue (web)", "stack": "vue", "status": "fail", "passed": 4, "failed": 2, "skipped": 0, "coverage": 40.0, "seconds": 22}` |
| Result status | one of `pass`, `partial`, `fail`, `na` | `na` = does not apply |
| Saved results | `modules/<key>/results/<id>.json` | `{"fingerprint": "…", "head": "<commit>", "sources": {folder: commit}, "recheck": "…", "checks": {…}}` |
| Report | `modules/<key>/reports/<id>.md` | linked from the learner's name; written by every run, not kept in git |
| Learner page data | `trainer-reports/<key>/learners/<id>.json`: `id`, `name`, `rank`, `count`, `percent`, `earned`, `total`, `band`, `passed`, `needs`, `good`, `calc` (rows per item), `fix`, `checks` (with parts), `stack_list`, `repo`, `branch`, `commit`, `stopped`; `learners/index.json` lists every learner in rank order | `learner.html?id=hr--learner-one` reads `learners/hr--learner-one.json` |
| Site rows | `modules/<key>/site.json`: module title, week, projects, `updated`, `run`, `levels`, `scoring` (the rules), and per learner `level`, `passed`, `needs`, `should`, `earned`, `total`, `percent`, `band`, `marks`, every check with its items | `{"id": "hr--learner-one", "passed": false, "needs": ["Lint"], "earned": 70, "total": 90, "percent": 77.8, "band": "Good", …}` |
| Site data | `docs/data/site.js`: `window.GAC = {results: {generated, modules: [site rows, active first]}, scoring, glossary, steps, guide}` | read by every page's scripts |
| Scoring rules | `config/scoring.yml` (module override: `scoring:` in `module.yml`); copied into `site.js` | read by `scripts/scoring.py`, how-it-works and the guide |
| Page steps | `config/site/how-it-works.json`: one entry per stop of the map (title, what, steps, facts) | read by `docs/assets/js/how-it-works.js` |
| Guide | `config/guide.yml` (title, lede, path, rules: must, must_not, should, should_not, good, yours, each `{text, example}`; links) plus `modules/<key>/guide.yml` (stories: project, title, who, problem, done, decide; optional rules) | read by `docs/assets/js/guide.js` |
| Reader files | `docs:` in `config/guide.yml` plus every brief, bundled as `guide.docs` (`{key: {path, text}}`, key = the path in lower case with dashes; a brief's title drops its level) | read by `docs/assets/js/read.js` at `read.html?doc=<key>` |
| CodeQL result | one file per language | `codeql-javascript.json` |
| SonarCloud project | `<SONAR_PROJECT_PREFIX>_<id>` | `gac_hr--learner-one` |

---

## 8. Settings resolution

```mermaid
flowchart TB
  A["config/settings.conf<br/>defaults, in git"] --> M{"merge,<br/>later wins"}
  B["Repo Variables<br/>(VARS_JSON)"] --> M
  C["Process environment"] --> M
  D["module.yml env:"] --> M
  E["learner env:"] --> M
  M --> K{"key known in<br/>settings.conf?"}
  K -- yes --> S["Settings for this learner"]
  K -- no --> X["Reported as a mistake<br/>on the scoreboard"]
```

Every check receives the merged settings of its learner, so one module (or one learner) can have its own deadline,
limits or tracks without touching anyone else.

---

## 9. Results and scoring

```mermaid
stateDiagram-v2
  [*] --> Planned: learner in matrix
  Planned --> Pass: check succeeded
  Planned --> Partial: some parts, linters or tools passed
  Planned --> Fail: check found problems
  Planned --> NA: not in track, no Docker, SonarCloud off
  Planned --> Missing: job did not finish (no result file)
  Pass --> [*]
  Partial --> [*]
  Fail --> [*]
  NA --> [*]
  Missing --> [*]
```

| State | Mark | Earns (default `partial: ratio`) |
|---|---|---|
| pass | ✅ | all the item's marks |
| partial | 🟡 | the share of its parts that passed (unit tests by part, lint by linter, security by tool, quality by tool, AI-DLC by item) |
| fail | ❌ | 0 |
| na | n/a | earns 0, never fails anyone; the total stays 100 |
| missing | ⚠️ | 0 |

`scripts/scoring.py` turns the check results the jobs already wrote into **marks**, following `config/scoring.yml`
(a module's `scoring:` block in `module.yml` overrides it):

- each **item** reads one check, or only some of its parts (`only` / `except` by part name: BMAD and Gitleaks are
  items of their own this way), and is worth its `marks`;
- each item has a **category**; every item of a category with `required: true` (default: `must`) must be a full
  pass for the learner to pass, `should` items are listed as next to fix, `good` items only add marks;
- **total** = marks earned out of 100 (every item's marks; an n/a item earns 0), as a percent, with a **band** from `bands`.

The scoreboard, the reports, the CSV and the results site all read the same summary, and each module's
`site.json` carries its rules, so the site draws whatever items and categories the file lists.

---

## 10. Security architecture

```mermaid
flowchart TB
  subgraph trusted["Trusted zone"]
    plan["plan job<br/>contents: read"]
    board["scoreboard job<br/>contents: write<br/>runs no learner code"]
    secrets[("Repo secrets<br/>SONAR_TOKEN")]
  end
  subgraph untrusted["Untrusted zone: runs learner code"]
    scan["scan"]
    test["test"]
    codeql["codeql"]
  end
  subgraph limited["Limited zone"]
    sonarjob["sonar job<br/>token passed only to the<br/>scanner container"]
  end
  secrets -. "only" .-> sonarjob
  scan -->|"result files"| board
  test -->|"result files"| board
  codeql -->|"result files"| board
  sonarjob -->|"result files"| board
```

| Control | How |
|---|---|
| Least privilege | Workflow default `contents: read`; only the scoreboard job has `contents: write` |
| Per-learner caches | Package caches are keyed by learner id, so no learner's packages are restored in another learner's job |
| No credentials in learner jobs | Learner checkouts use `persist-credentials: false`; no secrets in scan, test or codeql |
| Token isolation | `SONAR_TOKEN` goes only into the SonarScanner container; the .NET build mode runs builds without it |
| Input safety | Browser form inputs reach scripts as environment variables, never as shell text; module keys are validated |
| No secrets in git | `config/settings.conf` is public; `.env` files are ignored; Gitleaks scans learners' full history |
| Tool isolation | Lint and security tools run in containers with the repo mounted |
| Pinned supply chain | Actions pinned to commit SHAs (Dependabot updates them); tool images pinned to versions |
| Push without stored credentials | Checkouts use `persist-credentials: false`; the push passes the token for that command only |
| Workflow audit | zizmor finds nothing; accepted findings are listed with reasons in `.github/zizmor.yml` |

Residual risk: a learner controls their own tests and can fake a pass in their own repo. The checker cannot
prevent that; trainer review can.

---

## 11. Extension points

| To add | Change | Code change? |
|---|---|---|
| A module | Actions → new-module (or `new_module.py`) | no |
| A learner | `modules/<key>/submissions.yml` | no |
| A rule change | `config/settings.conf`, repo Variables, `module.yml` or learner `env:` | no |
| A stack | an entry in `config/stacks.yml` (and a toolchain input if it needs a new runtime) | rarely |
| A document requirement | `AIDLC_FILES_*`, `BMAD_FILES`, `AIDLC_DIAGRAMS`, `README_SECTIONS` settings | no |
| A track | a `TRACK_<NAME>` setting listing its checks (plus document rules in `aidlc_check.py` if special) | small |
| A new check | a function in `checks.py`, a step in `check-all.yml`, a title in `scoreboard.py` | yes |
