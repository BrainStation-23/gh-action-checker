# GitHub Action Checker

Checks every learner's project automatically, module after module, on free GitHub Actions.

- Each **module** (HR this week, another module later) has **three project sets** (project 1, 2 and 3).
- Each learner picks one set and builds it in **their own public repo**, in any stack.
- This repo clones those repos (nothing is added to them), runs the same checks on all of them, and writes a
  **scoreboard** per module.
- No server, no paid account, no token. Your computer is needed once, to push this folder; after that
  everything happens in the browser.

Results site, updated after every run: `docs/index.html`, served by GitHub Pages once [Step 5](#step-5--turn-on-the-results-site) is done.
One-page visual map of a run: [docs/how-it-works.html](docs/how-it-works.html).

How it is built and the full journey, with diagrams: [ARCHITECTURE.md](ARCHITECTURE.md). What learners submit
and every permitted stack name: [SUBMISSION-FORMAT.md](SUBMISSION-FORMAT.md).

## Contents

1. [How it works](#1-how-it-works)
2. [Who does what](#2-who-does-what)
3. [First-time setup (admin, about 15 minutes)](#3-first-time-setup-admin-about-15-minutes)
4. [Every week: add a module](#4-every-week-add-a-module)
5. [Add the learners](#5-add-the-learners)
6. [Onboard a learner](#6-onboard-a-learner)
7. [What is checked](#7-what-is-checked)
8. [Tracks and stacks](#8-tracks-and-stacks)
9. [Change the rules](#9-change-the-rules)
10. [SonarCloud (optional)](#10-sonarcloud-optional)
11. [Read the results](#11-read-the-results)
12. [Troubleshooting](#12-troubleshooting)
13. [Security and limits](#13-security-and-limits)
14. [Repository layout](#14-repository-layout)
15. [Maintaining the checker](#15-maintaining-the-checker)
16. [বাংলায় সংক্ষেপে](#16-বাংলায়-সংক্ষেপে)

---

## 1. How it works

### The big picture

```mermaid
flowchart LR
  subgraph learners["Learners: public repos, any stack"]
    L1["learner-1/hr-leave"]
    L2["learner-2/hr-recruitment"]
    L3["learner-3/hr-fleet"]
  end
  subgraph checker["This repo (public)"]
    M["modules/hr/<br/>module.yml<br/>submissions.yml<br/>projects/*/brief.md"]
    C["config/settings.conf<br/>config/stacks.yml"]
    W["GitHub Actions<br/>check-all workflow"]
    S["SCOREBOARD.md<br/>modules/hr/SCOREBOARD.md"]
  end
  M --> W
  C --> W
  L1 -. "clone, read only" .-> W
  L2 -. "clone, read only" .-> W
  L3 -. "clone, read only" .-> W
  W --> S
  T(["Trainer"]) -->|"edits in the browser"| M
  T -->|"reads"| S
```

### What one run does

```mermaid
flowchart TB
  start(["Trigger: Run workflow, the daily schedule (18:00 UTC),<br/>or saving a file under modules/ or config/"]) --> plan
  plan["plan<br/>read active modules and learners, validate them,<br/>skip repos with no new commit, build job lists"] --> scan & test & codeql & sonar
  subgraph perlearner["For each learner, in parallel"]
    scan["scan<br/>AI-DLC + BMAD + docs, lint,<br/>security, Docker, complexity, duplication"]
    test["test<br/>install + unit tests + coverage,<br/>then architecture and run<br/>(macOS for iOS)"]
    codeql["codeql<br/>one job per language"]
    sonar["sonar<br/>optional, needs a token"]
  end
  scan & test & codeql & sonar --> board["scoreboard<br/>merge new and saved results, write scoreboards<br/>and reports, commit them to main"]
```

### Timeline of a run

```mermaid
sequenceDiagram
  actor Trainer
  participant GH as GitHub Actions
  participant Repo as Learner repo
  participant Board as Scoreboards
  Trainer->>GH: Run workflow (or schedule, or save submissions.yml)
  GH->>GH: plan: read modules/*/submissions.yml
  loop each learner, up to 20 jobs at once
    GH->>Repo: clone read-only, move to the last commit before the deadline
    GH->>GH: scan, test, codeql, sonar
  end
  GH->>Board: write SCOREBOARD.md files and commit
  Trainer->>Board: open SCOREBOARD.md
```

### How it stays fast

| Step | What saves time |
|---|---|
| Plan | Asks GitHub for each repo's latest commit (no clone). A learner with no new commit and no rule change keeps the saved result and gets no jobs |
| Checkout | Jobs check out the exact commit the plan saw. Only the scan job (Gitleaks, deadline) takes full history with file contents; the others skip old file contents |
| Scan | The tool images download in the background while the quick checks (AI-DLC, complexity, duplication) run |
| Lint | `LINT_FLAVOR=auto` picks the MegaLinter image for the learner's stacks (for example `javascript`, `go`, `dotnetweb`), several GB smaller than the full image |
| Tests | Packages (npm, pip, Composer, Go, Cargo, NuGet, Maven, Gradle, pub, Playwright browsers) are cached per learner and reused while the lock files stay the same |
| Parallel | Every learner's scan, test, CodeQL and SonarCloud jobs run at the same time, up to 20 jobs |
| Runs | A newer run cancels an older one still running |

---

## 2. Who does what

| Who | Does | Where |
|---|---|---|
| **Admin** (once) | Creates the public repo, pushes this folder, sets Actions permissions | GitHub settings |
| **Trainer** (every module) | Creates the module, writes or reviews the briefs, lists the learners, sets the deadline, reads scoreboards | Browser: the Actions tab and the ✏️ edit button |
| **Learner** | Copies `starter/` into a new public repo, builds the brief with BMAD and AI-DLC, pushes before the deadline | Their own repo |
| **The checker** | Clones, checks and scores every repo; runs daily and on every change | GitHub Actions |

---

## 3. First-time setup (admin, about 15 minutes)

### Step 1 · Create the repo
1. In your GitHub organisation (a free one works), click **New repository**.
2. Name it, for example `gh-action-checker`, and choose **Public**: Actions minutes are free and unlimited only on
   public repos. Do not add a README or `.gitignore`; this folder has them.

### Step 2 · Push this folder
```bash
cd gh-action-checker
```
```bash
git remote add origin https://github.com/<org>/gh-action-checker.git
```
```bash
git push -u origin main
```
**Check:** the repo page shows `modules/`, `scripts/`, `starter/` and this README.

### Step 3 · Allow the workflows to run and save
1. Repo **Settings → Actions → General**.
2. **Actions permissions:** *Allow all actions and reusable workflows*. The checks use public actions such as
   `actions/setup-node` and `github/codeql-action`; if your organisation restricts this, ask its owner.
3. **Workflow permissions:** *Read and write permissions* → **Save**. Without it everything runs, but the
   scoreboard cannot be saved.
4. Leave *Allow GitHub Actions to create and approve pull requests* **unticked**; nothing here needs it.

### Step 4 · Try an empty run
1. **Actions → check-all → Run workflow → Run workflow**.
2. **Check:** within a minute or two the run is green with the notice *No learners to check yet*, and
   `SCOREBOARD.md` was committed by `scoreboard-bot`.
3. Pull before your next push from a computer (`git pull`), because the bot commits too.

### Step 5 · Turn on the results site
1. Repo **Settings → Pages**.
2. **Source:** *Deploy from a branch*; **Branch:** `main`, folder **`/docs`** → **Save**.
3. **Check:** after a minute, the address GitHub shows (`https://<org>.github.io/gh-action-checker/`) opens the
   results page. Until the first run with learners it says *No run has finished yet*.

The site shows the same names and results as `SCOREBOARD.md`, to anyone with the link, like everything in a public
repo. It needs no server and no secret: the scoreboard job writes `docs/data/site.js` and commits it, and
GitHub Pages republishes the page by itself.

The site has four pages: Results, How it works, the candidate guide (`docs/guide.html`) to send to learners
before they start, and the question paper (`docs/paper.html`). The paper shows each project as a brief the way a
product owner receives it, with what they ask for and how it should feel to use. Pick the projects and, if you like, a
deadline, then download them as PDF, Excel, text or Markdown; the instructions every project shares, in groups from
start to hand-in, download on their own the same four ways. The files are made in the browser from the page's data; nothing is sent anywhere. To look at it on your own computer, open `docs/index.html` straight from disk: the data is a
script, so no server is needed. After you edit `config/guide.yml`, a module's `guide.yml` or a file in
`config/site/`, rebuild the data on your computer:

```bash
python3 scripts/site_data.py
```

On GitHub the `site` workflow does this by itself after a push that changes one of those files, a brief,
`README.md`, `ARCHITECTURE.md`, `SECURITY.md`, `SUBMISSION-FORMAT.md` or `starter/GUIDE.md` (the reader shows them).

### Step 6 · Prepare the first module
The HR module is ready in `modules/hr/`:
- `module.yml`: title, week, the three project sets, the module's rules and,
  if wanted, its own `scoring:` changes;
- `projects/project-1..3/brief.md`: the briefs;
- `guide.yml`: the three projects as briefs, the way a product owner receives them (the business, what went wrong,
  the task, what they ask for, how it should feel to use, what to decide, what is out of scope). Learners derive the
  BRD, PRD, epics, user stories, acceptance criteria and QA checkpoints from it with BMAD; the project 1 brief explains
  the most and the project 3 brief the least, plus the module's shared rules and words. The candidate guide and the question
  paper read it; the instructions and words every module shares are in `config/guide.yml`;
- `problem-statements.md`: the question paper as markdown, written from `guide.yml` by `scripts/site_data.py`
  (do not edit it by hand);
- `submissions.yml`: sample learners, all `skip: true`.

Set the deadline in `modules/hr/module.yml` (✏️ in the browser):
```yaml
env:
  SUBMISSION_DEADLINE: "2026-12-20T17:00:00+06:00"   # the last commit before this time is checked
```

Then [add the learners](#5-add-the-learners). Setup is done.

---

## 4. Every week: add a module

```mermaid
flowchart LR
  A["Actions → new-module<br/>→ Run workflow"] --> B["Fill in key, title, week,<br/>project sets, stop older modules"]
  B --> C["Bot commits<br/>modules/key/"]
  C --> D["Write the briefs<br/>(✏️ in the browser)"]
  D --> E["List the learners<br/>in submissions.yml"]
  E --> F["Saving starts<br/>a check by itself"]
```

### In the browser (no computer needed)
1. **Actions → new-module → Run workflow**.
2. Fill in:

   | Field | Example | Meaning |
   |---|---|---|
   | key | `sales` | Folder name: lowercase letters, digits, dashes |
   | title | `Sales module` | Shown on the scoreboards |
   | week | `Week 2` | Free text |
   | projects | `3` | How many project sets |
   | deactivate_others | ticked | Earlier modules stop running daily; their scoreboards stay |

3. **Run workflow**. The run page links the files to fill in.
4. Write `modules/sales/projects/project-1..3/brief.md` and the stories in `modules/sales/guide.yml` (the
   template lists every field). `problem-statements.md` is then written by itself.
   Adjust the limits in `module.yml` (`env:`).
5. List the learners in `modules/sales/submissions.yml`. Saving starts a check.

### Or on a computer
```bash
python3 scripts/new_module.py sales "Sales module" --week "Week 2" --deactivate-others
```
Then commit and push. `--projects 4` makes four sets.

Project keys (`project-1` …) can be renamed in `module.yml`, for example to `leave`, `recruitment`, `fleet`. Learners'
`project:` must use the same keys, and the folders under `projects/` must match.

---

## 5. Add the learners

Learners send their filled-in `SUBMISSION.md` (from the starter). Copy its YAML block into
`modules/<module>/submissions.yml` (✏️ in the browser). Every field, every permitted stack name and examples per
project: [SUBMISSION-FORMAT.md](SUBMISSION-FORMAT.md). One entry per learner:

```yaml
submissions:
  - name: Learner One                  # shown on the scoreboard
    repo: learner-one/hr-leave         # or https://github.com/learner-one/hr-leave (must be public)
    project: project-1                 # a key from module.yml
    track: code                        # code | design | service-desk
    stack: node                        # one app at the repo root

  - name: Learner Two
    repo: learner-two/hr-recruitment
    project: project-2
    parts:                             # several apps in folders
      - { path: api, stack: dotnet }
      - { path: web, stack: angular }

  - name: Learner Three
    repo: learner-three/hr-fleet
    project: project-3
    stack: go
    env: { MIN_COVERAGE: "60" }        # a rule for this learner only
```

| Field | Required | Meaning |
|---|---|---|
| `name` | yes | Shown on the scoreboard; also used to run one learner |
| `repo` | yes | `owner/name` or a full GitHub URL; must be public |
| `project` | yes | A key from the module's `projects:` |
| `track` | no (default `code`) | `code`, `design` or `service-desk` ([tracks](#8-tracks-and-stacks)) |
| `stack` | for code | One or a list from `config/stacks.yml`; everyday names work (`.NET`, `Vue.js`, `golang`) |
| `parts` | instead of `stack` | Several apps, each with `path` and `stack` |
| `ref` | no | Branch or tag to check (otherwise the default branch) |
| `install` / `test` | no | Own commands, run at the repo root |
| `env` | no | Rule changes for this learner only |
| `skip` | no | `true` leaves the entry out |

Mistakes (unknown stack, project or setting, bad repo link) appear in the scoreboard's *mistakes* section; the
other learners still run.

---

## 6. Onboard a learner

Give each learner two things: **the `starter/` folder** and **their brief** (or problem statement).

```mermaid
flowchart TB
  A["1 · New public repo,<br/>copy everything from starter/"] --> B["2 · npx bmad-method install,<br/>commit the _bmad/ folder"]
  B --> C["3 · Start with AWS AI-DLC; in its requirement<br/>and story stages BMAD agents write requirement<br/>analysis, BRD, PRD, SRS, personas, epics, stories"]
  C --> D["4 · AI-DLC goes on: execution plan,<br/>architecture and ERD, code, tests,<br/>build-and-test summary"]
  D --> E["5 · README, OpenAPI, lint,<br/>tests, dependency audit"]
  E --> F["6 · Fill in SUBMISSION.md, push before<br/>the deadline, send the repo link"]
```

What the starter holds:

| File or folder | Purpose |
|---|---|
| `GUIDE.md` | What to deliver, in which stage, where, and how it is checked |
| `ENGINEERING-RULES.md` | Clean code, API, tests, security and git rules; per stack the linter, test framework, coverage report, audit and OpenAPI tool |
| `README.md` | The project README template |
| `SUBMISSION.md` | The form the learner fills in and sends: name, repo, project, track, stack |
| `aidlc-docs/` | Templates for every document, with `<…>` lines to replace |
| `.aidlc/aidlc-rules/` | AWS AI-DLC rules v1.0.1 (MIT-0 licence in `.aidlc/LICENSE`) |
| `.gitignore`, `.gitattributes`, `.editorconfig` | Ignore list for every stack and AI tool; LF line endings; shared editor settings |
| `.env.example` | Invented placeholder settings; copy to `.env`, which is never committed |
| `.pre-commit-config.yaml` | Optional: blocks a secret or private key before it reaches git history |
| `Makefile.example` | Optional custom install and test commands |

Who writes what:

| Documents | Written with | Saved in `aidlc-docs/` |
|---|---|---|
| Requirement analysis, BRD | BMAD Analyst | `inception/requirements/` |
| PRD, SRS | BMAD PM (with the Architect) | `inception/requirements/` |
| Personas, epics, stories with Given/When/Then | BMAD PM, PO or SM | `inception/user-stories/` |
| Execution plan | AWS AI-DLC | `inception/plans/` |
| Architecture (with diagrams), data model (ERD) | AWS AI-DLC | `inception/application-design/` |
| Per-unit notes, build-and-test summary, trace matrix | AWS AI-DLC | `construction/` |

An untouched starter never passes: template lines (`<…>`) fail the AI-DLC check until they are replaced.

---

## 7. What is checked

| Check | Tool | Passes when |
|---|---|---|
| **AI-DLC, BMAD and docs** | `scripts/aidlc_check.py` | Every required document exists with no template lines; `aidlc-state.md` shows progress; `audit.md` exists; every `[Answer]:` is filled; architecture and data model headings; an architecture diagram and an ERD (Mermaid or image); enough stories, each with a Given/When/Then criterion; BMAD installed (`_bmad/` or `.bmad-core/`) and each business document names its BMAD agent; `README.md` long enough with Setup, Usage and Tests; a `.gitignore` that covers `.env` and every AI tool folder, no AI tool folder (`.claude/`, `.cursor/`, `.agents/`...) committed, and a `.dockerignore` (covering `.git` and `.env`) beside each Dockerfile; backend stacks commit an OpenAPI document. Design sections, diagrams and API docs earn their marks under Architecture and implementation |
| **Lint** | MegaLinter (image picked per stack) | No lint errors; the report lists every linter and its error count |
| **Architecture and implementation** | `scripts/architecture_check.py` (in the test job) | Architecture: the design has architecture and data model headings, an architecture diagram and an ERD; every submitted part (stack and folder) exists, holds code and is named in the design; each backend part keeps at least `ARCHITECTURE_LAYERS_MIN` of entry points, logic and data in their own folders; backend parts commit an OpenAPI document. Implementation: the project runs. A compose file is started (`up --build --wait`) and every service must stay up with a published port answering; without one, each part's `run` command (`config/stacks.yml`, listening on `$PORT`) must start and answer on one of `RUN_PATHS`, and a web or mobile part's `build` must pass |
| **Unit tests** | The stack's own test command, per part | Every part (stack and folder) passes; the report shows tests passed, failed and skipped, coverage and time per part (fails below `MIN_COVERAGE` when set) |
| **Security** | Gitleaks, Trivy, Semgrep | No secret in the git history; no fixable HIGH or CRITICAL dependency issue; no risky code pattern |
| **Docker** | `docker compose`, `docker build` | Docker files, if any, are valid and build (optionally start and answer a URL). No Docker shows "no Docker": it never fails anyone but earns 0 of its 5 marks, and fails the learner when `DOCKER_REQUIRED=true` |
| **Code quality** | CodeQL, lizard, jscpd | No CodeQL errors; few functions above complexity 15; duplication under 5% |
| **SonarCloud** (optional) | SonarCloud | The quality gate passes |

Each check ends as ✅ **pass**, ❌ **fail**, or 🟡 **partial** when its parts are independent and only some passed:
unit tests (some stacks or folders pass), lint (some linters clean), security (some tools clean), architecture and
implementation (some of its parts pass) and code quality (some tools pass). A project start cut off by the time limit
gives architecture no result, to be re-run. The AI-DLC check is a gate: pass or fail, with every item listed.

### Marks, categories and passing (`config/scoring.yml`)

Every rule about marks lives in one file, `config/scoring.yml`; a module can change any of it in a `scoring:` block
of its `module.yml` (items and categories merge by key). No code changes when a rule changes.

- **Items.** Each scored item reads one check, or some of its parts (`only` / `except` by part name), and is worth
  a number of **marks**, 100 in all. Default: AI-DLC and docs 15, BMAD 5, Lint 10, Architecture and
  implementation 15 (the architecture matches the design and the project starts and answers), Unit tests 20, No secrets 5, Dependencies and risky code (Trivy, Semgrep) 10, Code quality 10, Docker 5,
  SonarCloud 5.
- **Categories.** `must` (needed in full to pass), `should` (never needed to pass, listed as next to fix) and
  `good` (never needed to pass, earns marks when it passes). Any category can be added or renamed; `required: true` makes it needed to pass.
- **Partial.** `partial: ratio` earns the share of the parts that passed (2 of 3 linters clean = 66.7% of Lint's
  marks); `half` earns 50%; `none` earns nothing. An item can set its own.
- **Total.** Always 100: every item keeps its listed marks. An item that does not apply ("n/a": not in the track,
  no Docker, SonarCloud off) earns 0 of its marks but never fails anyone. The percent equals the marks out of 100.
- **Bands.** Excellent 85%+, Good 70%+, Fair 50%+, Needs work below.

A learner **passes** only when every item of a required category passed in full (🟡 partial is not enough).
A should or good item that fails, has no result, or does not apply never fails a learner: it only changes the
marks (one that does not apply earns 0).

| Must pass (default) | Good to have (default) |
|---|---|
| AI-DLC documents and repo docs (the AI-DLC row except BMAD, design sections, diagrams and API docs) | Dependencies and risky code: Trivy and Semgrep |
| BMAD: installed, and each business document names its BMAD agent | Docker |
| Lint: every linter clean | Code quality: CodeQL, complexity, duplication |
| Architecture and implementation: the code matches the design and the project runs | SonarCloud |
| Unit tests: every part passes | |
| No secrets: Gitleaks finds none in the git history | |

The design and service-desk tracks have no unit tests, so their total and must-pass items leave tests out.
Code conventions per stack (PSR-12, PHPStan, ESLint and the rest), what the lint job covers today and its gaps:
[aidlc-docs/scoring-config-2026-12-10/conventions-analysis.md](aidlc-docs/scoring-config-2026-12-10/conventions-analysis.md).

### Compared with SonarQube

| | SonarCloud | This checker without SonarCloud |
|---|---|---|
| Account or token | needed | none |
| Bugs, security | yes | CodeQL, Semgrep |
| Vulnerable dependencies, leaked secrets | limited | Trivy, Gitleaks |
| Code smells | strong | CodeQL quality queries, MegaLinter |
| Complexity, duplication, coverage | yes | lizard, jscpd, `scripts/coverage.py` |
| A–E ratings, dashboard, trends | yes | no (scoreboard table; history in git) |
| AI-DLC, BMAD, Docker, all learners in one table | no | yes |
| Judges whether the design is *good* | no | no; it checks the design is written and drawn |

Both can run together: see [SonarCloud](#10-sonarcloud-optional).

---

## 8. Tracks and stacks

| Track | For | Checks |
|---|---|---|
| `code` | Any stack below | All |
| `design` | UX-UI | AI-DLC (plus files in `design/`), lint, security |
| `service-desk` | Service desk | AI-DLC (plus 300 words of process docs in `docs/`), lint, security |

Supported stacks (`config/stacks.yml`): Node, React, Vue, Angular, React Native, .NET, PHP, Go, Rust, Python,
Java, Kotlin, Android, iOS (macOS runner), Flutter, Playwright, Cypress, static. CodeQL has no PHP or Dart; those
still get every other check.

Which test command runs (first match wins):
1. `install:` / `test:` in the learner's entry;
2. the repo's own `Makefile` targets `install` and `test`;
3. the stack's commands from `config/stacks.yml`, run in each part's folder.

To add a stack, add an entry to `config/stacks.yml` (aliases, toolchain, install, test, CodeQL language).

---

## 9. Change the rules

No rule lives in the scripts. Each sits in one of four files, all public and in git:

| File | What it holds |
|---|---|
| `config/settings.conf` | Numbers and switches with safe defaults (coverage, timeouts, tools on or off), changeable per module or learner, below |
| `config/stacks.yml` | Per stack: names, toolchains, install, test, run and build commands, CodeQL language, lint image, and optional `layers:` for Architecture |
| `config/rules.yml` | Rules not tied to one stack: AI-DLC items per track and the diagram kinds, the default back-end layers, folders each check skips, code file endings, toolchain versions, lint image pairs, security exit codes |
| `config/scoring.yml` | Items, marks, must-pass and good-to-have, partial marks, bands |

Architecture layers are checked per stack: a stack with `layers:` in `stacks.yml` uses its own; a back-end stack
(`API_DOCS_STACKS`) without one uses the default in `rules.yml`; front-end and mobile parts are checked by building
or starting them instead. A change to `stacks.yml` or `rules.yml` makes the next run check everyone again.

A setting can be changed at four levels; the most specific wins:

```mermaid
flowchart LR
  A["config/settings.conf<br/>everyone, in git"] --> B["Repo Variables<br/>everyone, no commit"]
  B --> C["module.yml env:<br/>one module"]
  C --> D["learner env:<br/>one learner"]
  D --> R(["Setting used"])
```

| Level | Where | Typical use |
|---|---|---|
| 1 | `config/settings.conf` | Defaults for everyone |
| 2 | Repo **Settings → Secrets and variables → Actions → Variables** (same name) | A change without a commit |
| 3 | `env:` in `modules/<module>/module.yml` | A module's deadline and limits |
| 4 | `env:` in one learner's entry | An exception for one person |

A misspelt setting name is reported as a mistake, never silently ignored.

### Settings you will use most

| Setting | Default | What it does |
|---|---|---|
| `SUBMISSION_DEADLINE` | empty (latest commit) | ISO time; each repo's last commit before it is checked |
| `TRACK_CODE` | `aidlc,lint,test,security,docker,quality,sonar` | Which checks a track runs |
| `MIN_COVERAGE` | `0` | Fails tests below this line coverage % |
| `AIDLC_MIN_STORIES` | `5` | Stories needed, each with a Given/When/Then criterion |
| `AIDLC_DIAGRAMS` | `architecture,data-model` | Diagrams the design must contain |
| `BMAD_REQUIRED` | `true` | BMAD installed and named in business documents |
| `README_MIN_WORDS` | `150` | README length |
| `IGNORE_FILES_REQUIRED` | true | `.gitignore`, `.dockerignore` and no committed AI tool folder are needed to pass (false: a warning) |
| `GITIGNORE_MUST_COVER`, `DOCKERIGNORE_MUST_COVER` | `.env`; `.git,.env` | What each ignore file must cover |
| `AI_TOOL_DIRS` | `.claude`, `.cursor`, `.agents`... | AI assistant folders: covered by `.gitignore`, never committed |
| `API_DOCS_STACKS` | backend stacks | Stacks that must commit an OpenAPI document |
| `LINT_FLAVOR` | `auto` | Smallest MegaLinter image for the learner's stacks; or name one (`all`, `cupcake`, `javascript` …) |
| `SECURITY_TOOLS` | `gitleaks,trivy,semgrep` | Security tools to run |
| `TRIVY_SEVERITY` | `HIGH,CRITICAL` | Dependency severities that fail |
| `QUALITY_TOOLS` | `codeql,complexity,duplication` | Quality tools to run |
| `COMPLEXITY_MAX` | `15` | Complexity limit per function |
| `DUPLICATION_MAX_PERCENT` | `5` | Copy-paste limit |
| `DOCKER_REQUIRED` | `false` | `true` fails repos without Docker |
| `DOCKER_SMOKE` / `DOCKER_SMOKE_URL` | `false` / `http://localhost:8080/` | Start the app and call a URL |
| `ARCHITECTURE_LAYERS_MIN` | `2` | Layers (entry points, logic, data) a backend part needs |
| `RUN_APP` | `true` | Architecture and implementation starts the project (installing its packages first when the unit tests left none, and building before `npm start`); `false` checks the architecture only |
| `RUN_WAIT_SECONDS` / `RUN_TIMEOUT_MINUTES` | `90` / `10` | How long a started app has to answer; time limit for compose up or a build |
| `RUN_PORT` / `RUN_PATHS` | `18080` / `/,/health,...` | First port tried as `$PORT` (a busy one is skipped); paths tried (any answer below 500 counts) |
| `SONAR_ENABLED` | `true` | Runs only when a token exists too |

The HR module already lowers some limits for a few hours of work (3 stories, 100-word README, no coverage
floor); see `modules/hr/module.yml`.

---

## 10. SonarCloud (optional)

Off until a token exists. One free account and one token cover every learner and module.

1. **sonarcloud.io → Log in with GitHub** (a personal account is enough).
2. **+ → Create new organization → create one manually**, free plan. Note the organization **key**.
3. **My Account → Security → Generate token**.
4. In this repo, **Settings → Secrets and variables → Actions**:
   - **Secrets → New repository secret:** `SONAR_TOKEN` = the token;
   - **Variables → New repository variable:** `SONAR_ORGANIZATION` = the key.
5. Run check-all. Each learner gets a public SonarCloud project `gac_<module>--<learner>` (created
   automatically) and a SonarCloud column on the scoreboard. Learners need no account.

The token never reaches learner code: the scanner runs in its own container and builds nothing. C# needs a build,
so .NET-only repos show n/a (CodeQL still checks C#). `SONAR_BUILD_DOTNET=true` builds .NET next to the token
(kept out of the build's environment), at your own risk. `SONAR_ENABLED=false` turns SonarCloud off.

---

## 11. Read the results

| Where | Shows |
|---|---|
| Results site (`docs/index.html` on GitHub Pages) | Every module and learner: who passed, marks per item, percent and band, the full report of anyone with one click, and charts of the group (every item, how the marks spread, bands, levels, unit tests by stack). Search, filters by result, levels and projects (pick several), sort, group by level, each learner's GitHub picture, light and dark theme; works on a phone |
| `SCOREBOARD.md` | Every module: learners, average marks, how many passed every must-pass item |
| `modules/<module>/SCOREBOARD.md` | One row per learner with a **Result** (✅ passed, or ❌ and the must-pass items still needed), the marks of every item, total, percent and band; an overview per item (how many ✅ 🟡 ❌, average marks earned); results by stack (test runs, tests passed and failed, average coverage, lint) |
| `modules/<module>/reports/<learner>.md` | Everything for one learner: each check and why; unit tests by stack and folder with counts, coverage, time and the command run; lint by linter; security by tool; every AI-DLC item; every architecture and run item; code quality by tool and language, with the most complex functions. Click the learner's name on the scoreboard. Named after the learner, so not kept in git: written by every run, and locally by the offline command in section 15 |
| `modules/<module>/scoreboard.csv` | One row per learner: project, result, every item's status and marks, total, percent, band and every reason, for a spreadsheet |
| `modules/<module>/results/<learner>.json` | Saved results, so unchanged repos are not checked again |
| `trainer-reports/<module>/REPORT.html` | The trainer's report: stats, who did which project with each stack's logo, a stacks chart, ranking, marks by item, weak spots, a card per learner and the marking rules. Search, filters, Excel and Markdown export; light and dark; works on a phone. Every dropdown is searchable, and project, band and result take several values at once. A learner's card fills from that learner's data the first time it opens (a shimmer meanwhile; hovering the name loads it early) |
| `trainer-reports/<module>/learner.html?id=<learner>` | One page for every learner: rank, score, band, must-pass items still open, a bar per item, how the score adds up, what to fix first and every check in full. The data comes from `learners/<learner>.json`; the long list of checks is drawn when it comes near the screen. A missing or broken file shows what failed (page, server, file, version), the command that fixes it and the other learners |
| `trainer-reports/<module>/REPORT.md`, `learners/<learner>.md` | The same report as Markdown, and a copy of each learner's report (the copies are not kept in git) |
| Actions → check-all → a run | Each job; open a red one for its full log. Lint reports are attached as `lint-report-<learner>` |

The trainer reports are written by `scripts/summary.py` from `modules/<module>/site.json`; the workflow runs it after
every check run. The learner data files (`trainer-reports/<module>/learners/*.json`) and the learner Markdown reports
(`modules/<module>/reports/*.md`, `trainer-reports/<module>/learners/*.md`) are written again each time and not kept in
git, so after a pull run the script once, then serve the repo folder (a page opened from disk cannot read
them):

```bash
python3 scripts/summary.py
```
```bash
uv run --no-project --with pyyaml python3 scripts/serve.py
```

(`python3 -m http.server 8765 --bind 127.0.0.1` also serves the pages, without the Sync button.)

Then open `http://127.0.0.1:8765/`: the home page (`index.html`, also written by the script) lists every module
with its numbers, a link to its report and each learner's page, and the site's pages. Every trainer page has the
same top bar (home, the module's report, results site, how it works, guide, paper, theme); the report adds chips
that jump to each section. The home page filters by learner (search), modules, projects and marks, several of each,
with an order; the choice stays in the address, so a shared link shows the same view. Every dropdown on every page
has a search field. Every table sorts by any column (click its heading), and the longer ones get a search over
their rows and pages of 10, 25 or 50; every table has an **Export** menu (Text, Excel, Markdown, or PDF through
print) that saves the rows shown, across all pages, in their current order. Every scored item has its own icon in a
tinted glass tile (one colour per item), on the results site, the trainer pages and the learner page; stacks show
their brand mark the same way, and every dropdown, section title and band carries an icon. The top bar is frosted
glass. Learners appear by their GitHub picture everywhere (initials when there is none): on the results site the squares are a dock of pictures that grow under the pointer, a check on each learner who passed, and the chart dots are pictures too. A learner whose run stopped early is listed under **Not fully checked** with
the items it never reached. Served by `serve.py`, the top bar has a **Sync** button: it puts back the pages
an earlier Sync rebuilt, pulls the latest version (fast-forward only; a failed pull is shown with git's reason), rebuilds the scoreboards, trainer pages
and results site data, and reloads the page; the page shimmers while it runs. Pages open in the light theme until the reader picks dark. To share a learner's page as one file that needs no
server, add `--static`: it writes `trainer-reports/<module>/learners/<learner>.html` with the data inside (also not
kept in git).

A module scoreboard looks like this (invented data):

| Person | Project | Stack | Result | AI-DLC | BMAD | Lint | Arch | Tests | Secrets | Vulns | Quality | Docker | Sonar | Marks | % | Band |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Learner Two | project-3 | go | ✅ passed | ✅ 15 | ✅ 5 | ✅ 10 | ✅ 15 | ✅ 20 | ✅ 5 | 🟡 5/10 | ✅ 10 | ✅ 5 | n/a | 90/100 | 90% | Excellent |
| Learner One | project-1 | php, vue | ❌ needs BMAD, Lint, Unit tests | ✅ 15 | ❌ 0/5 | 🟡 6.7/10 | ✅ 15 | 🟡 10/20 | ✅ 5 | ✅ 10 | ✅ 10 | n/a | n/a | 71.7/100 | 71.7% | Good |

✅ pass · 🟡 partial · ❌ fail · ⚠️ no result (the job did not finish) · n/a not checked (earns 0). Every total is 100.
"🟡 6.7/10" on Lint means two of three linters were clean, so Lint earned two thirds of its 10 marks. Learner Two
passes with a 🟡 on Dependencies because that item is good to have; it cost 5 of its 10 marks.

And in Learner One's report, unit tests by stack:

| Part | Stack | Result | Passed | Failed | Skipped | Coverage | Time |
|---|---|---|---|---|---|---|---|
| php (api) | php | ✅ | 18 | 0 | 0 | 70.2% | 41s |
| vue (web) | vue | ❌ | 4 | 2 | 0 | 40.0% | 22s |

Test counts are read from each stack's own output (Jest, Vitest, pytest, dotnet test, PHPUnit, Go, Cargo, Maven,
Flutter, Playwright, Cypress, Karma, xcodebuild) or from JUnit XML reports (Gradle); "test count not read" means
the output had none of these.

Run part of it by hand: **Actions → check-all → Run workflow** with `module` = `hr` for one module, `only` = a
learner's name for one learner (always checked again; the scoreboard is not saved), and `force` to check everyone
again even without new commits.

Check only some learners and some sections, from the submissions file: add `recheck: [lint, test, architecture]`,
`recheck: { lint: true, test: false }` or `recheck: true` (every check) to those entries and push. The next run checks
only them, only for those sections; GitHub skips the rest, and every other result stays as saved.
A project in several repos, or several branches of one repo, lists the others under `sources:`, each cloned into
its own folder. Both are in [SUBMISSION-FORMAT.md](SUBMISSION-FORMAT.md), sections 8 and 9.

---

## 12. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Run green, but no learners checked | Every entry has `skip: true`, or the module is not `active` | Remove `skip`, or run with `module` = its key |
| **scoreboard** job red at *Save it* | Workflow permissions are read-only | [Step 3](#step-3--allow-the-workflows-to-run-and-save): Read and write |
| `git pull` refused: "local changes would be overwritten" by `site.js`, `site.json` or a scoreboard | An older Sync or a local rebuild rewrote those pages | `git stash`, then `git pull --ff-only`; they are rebuilt, so nothing is lost |
| `git push` from your computer rejected | The bot committed a scoreboard since your last pull | `git pull --rebase`, then push |
| A learner listed under *mistakes* | Unknown stack, project or setting, or a bad repo link | Fix the entry; the message names the field |
| Every job of one learner red at the checkout step | Repo is private, renamed or deleted | Learner makes it public, or fix `repo:` |
| Tests red: no test command | Stack not recognised, or an unusual setup | Set `stack`/`parts`, add a `Makefile`, or `install:`/`test:` in the entry |
| AI-DLC red: template lines left | Starter documents not filled in | Learner replaces every `<…>` line |
| AI-DLC red: BMAD not installed | `_bmad/` not committed | Learner runs `npx bmad-method install` and commits the folder |
| AI-DLC red: ignore files | No `.gitignore`, an AI tool folder committed, or a Dockerfile without `.dockerignore` | Learner copies the starter's `.gitignore` and `.dockerignore`, then `git rm -r --cached .claude` (or the folder named) |
| Security red: secret found | A key or `.env` was committed at some point | Learner rotates the secret; deleting the file is not enough (history) |
| A run was cancelled | A newer run was waiting behind another; GitHub keeps only the newest one | Wait for the latest run |
| A learner was not checked again | No new commit and no rule change since the saved result | Run with `force`, or `only` = their name |
| Unit tests show "test count not read" | The test runner printed no summary the checker knows | Results still count; add a JUnit XML reporter for counts |
| Actions do not start at all | Organisation policy blocks Actions or third-party actions | Ask the organisation owner to allow them for this repo |

---

## 13. Security and limits

- **Workflow hardening** (details in [SECURITY.md](SECURITY.md)): least-privilege permissions per job; every
  action pinned to a commit SHA and kept current by Dependabot; tool images pinned to versions; checkouts keep no
  credentials, and the push token is used for the push only; inputs reach scripts as environment variables;
  zizmor audit clean.
- **No secrets in files.** `config/settings.conf` holds public settings only. The one secret, `SONAR_TOKEN`, lives
  in GitHub Secrets. `.gitignore` keeps `.env` files out; the learners' starter `.gitignore` does the same.
- **Learner code is isolated.** Jobs that run learner code get a read-only token and no secrets, so they cannot
  change this repo. Only the scoreboard job can write, and it runs no learner code.
- **Public repos only.** Private learner repos would need a read token, a private checker repo and paid Actions
  minutes; CodeQL and SonarCloud are not free on private code. Not built.
- **Capacity.** Up to 20 jobs at once (5 on macOS); unlimited runs on a public repo. A first full run of 14
  learners takes roughly 20–40 minutes; later runs check only learners with new commits.
- **Dependency caches** are kept per learner, so one learner's packages never reach another learner's job.
- **Sync stays on this machine.** `serve.py` listens on 127.0.0.1 only, answers only to a loopback host name, serves
  no dot-file or dot-folder (`.git`, `.env`), and starts a sync only on a POST with the page's own header from a
  loopback origin, so another site cannot start one. A sync reads saved results; it never runs learner code.
- **Pictures from GitHub.** Every page shows a learner's avatar: the GitHub picture of the repo's owner, loaded
  by the reader's browser from `avatars.githubusercontent.com` (no referrer sent). An account with no picture, or a
  page read offline, shows the learner's initials instead. Nothing is sent to GitHub but the owner's user name.
- **Honest limits.** The checker proves documents exist, rules are followed and tests pass. It cannot judge
  whether a design is good, and a learner who wants to fake their own tests can. Review the work too.

---

## 14. Repository layout

```
README.md                           setup and daily use
ARCHITECTURE.md                     diagrams, structure, full journey
docs/                               the results site, served by GitHub Pages
  index.html                        results: every learner, marks per check, reports, charts
  how-it-works.html                 one-page visual map of a run
  guide.html                        candidate guide: the stories, the path, dos and don'ts, how marks work
  paper.html                        question paper: briefs by level; PDF, Excel, text and Markdown downloads
  read.html                         reader: a markdown file of the repo (briefs, submission format...) in the site's look
  data/site.js                      results, scoring, glossary, steps and guide in one script (written by the bot)
  assets/css/base.css               shared by every page: Geist type (Geist Mono for code and data), light and dark colours, glass, bar, footer, chips
  assets/js/combo.js                searchable dropdowns, one or several values; report pages inline it
  assets/css/combo.css              their look
  assets/js/datatable.js            sortable, searchable, paged tables; report pages inline it
  assets/css/datatable.css          their look
  assets/css/tiles.css              glass icon tiles (items, stacks, titles) and the frosted top bar
  assets/js/sync.js                 the Sync button, shown only when serve.py answers
  assets/fonts/                     Geist and Geist Mono, self-hosted variable woff2 (SIL OFL 1.1, OFL.txt beside it)
  assets/css/<page>.css             what only one page needs
  assets/js/icons.js                one icon sprite for every page, added inline so it also works from disk
  assets/js/theme-boot.js, site.js  shared: theme before paint, the theme switch, chip thumbs, the "/" search key
  assets/js/dom.js                  shared helpers: elements, icons, chip control
  assets/js/glossary.js             marks glossary terms in the text and shows their card on hover, focus or tap
  assets/js/results/                results page modules: data, table, report, charts, phone sheet
  assets/js/how-it-works.js         the map's stops, views and run animation
  assets/js/guide.js                the guide's slides, drawn from the guide data
  assets/js/paper.js, paper/        the paper page; model.js, pdf.js and xlsx.js write the downloads, no library
  assets/js/markdown.js, diagram.js markdown and Mermaid drawn as page elements, no outside script
  assets/js/read.js                 the reader: contents on the side, back to the guide
SUBMISSION-FORMAT.md                what learners submit: fields, permitted stack names, examples
aidlc-docs/<change>-<date>/          one folder per change to the checker: requirements, plan, verification
modules/
  hr/                               one module
    module.yml                      title, week, active, project sets, module rules
    projects/project-1..3/brief.md  briefs
    guide.yml                       the projects as product-owner briefs (guide and paper)
    problem-statements.md           the question paper as markdown (written from guide.yml)
    submissions.yml                 the learners
    SCOREBOARD.md, scoreboard.csv   results (written by the bot)
    reports/<learner>.md            one detailed report per learner (bot; not kept in git)
    site.json                       this module's rows for the results site (bot)
    results/<learner>.json          saved results for incremental runs (bot)
  _template/                        copied for a new module
SCOREBOARD.md                       index of every module
index.html                          home page for the trainer: every module, its report, each learner, filtered by
                                    learner, module, project and marks (scripts/summary.py)
trainer-reports/<key>/              the trainer's report (scripts/summary.py)
  REPORT.html, REPORT.md            the report, as a page and as Markdown
  learner.html                      one page for every learner: ?id=<learner>
  learners/<id>.md                  a copy of each learner's report (not kept in git)
  learners/<id>.json, index.json    each learner's data for the pages (written again each time, not in git)
config/
  settings.conf                     every rule and its default (public)
  stacks.yml                        per stack: tools, commands, CodeQL language, runner, layers
  rules.yml                         rules not tied to one stack: AI-DLC items, layers, skipped folders, toolchains
  scoring.yml                       items, marks, must / should / good to have, partial, bands
  guide.yml                         the candidate guide: the path, dos and don'ts for every module, links, the files the reader shows
  site/glossary.json                short terms (Trivy, CodeQL, AI-DLC...) and the card each one shows
  site/how-it-works.json            the steps of the how-it-works map
starter/                            what learners copy into their repo
.github/
  workflows/check-all.yml           the checks
  workflows/new-module.yml          creates a module from the browser
  workflows/site.yml                rebuilds the site's data and each problem-statements.md when the guide, a brief or a doc changes
  actions/toolchain/                installs Node, .NET, PHP, Go, Rust, Python, Java, Flutter as needed
scripts/
  submissions.py                    reads modules, learners, settings, stacks
  matrix.py                         learners → job lists; only new commits or changed rules
  state.py                          saved results, fingerprints, remote commit lookup
  checks.py                         runs one check for one learner
  test_check.py                     unit tests per part, with counts, coverage and time
  test_report.py                    reads test counts from every stack's output or JUnit XML
  scan_tools.py                     MegaLinter (per linter, flavour per stack), Gitleaks, Trivy, Semgrep
  aidlc_check.py                    AI-DLC, BMAD, diagrams, stories, README, ignore files, OpenAPI
  docker_check.py                   Docker files valid, build, optional start
  architecture_check.py             code matches the design (parts, layers, OpenAPI); the project starts and answers
  coverage.py                       reads lcov, Cobertura, JaCoCo, Clover, OpenCover, Go coverage
  sonar.py                          optional SonarCloud
  scoreboard.py                     results → scoreboards, overview, results by stack
  report.py                         one detailed report per learner
  site_data.py                      results → modules/<key>/site.json and docs/data/site.js
  summary.py                        site.json → trainer-reports/<key>/ (--static: a self-contained page per learner)
  report_html.py, report_tools.py   the trainer's report page: sections, filters, Excel and Markdown export
  report_learner.py                 the learner page and each learner's JSON
  report_look.py                    their shared look: top bar, glass, type, tooltips, avatars, shimmer, outage card, charts
  report_combo.py                   inlines the shared dropdown, table and sync scripts and styles into the report pages
  serve.py                          local server: the pages plus the Sync button's rebuild
  report_home.py                    the home page (index.html at the root)
  report_home_filter.py             the home page's filter bar (learner; modules, projects, marks, several each; order)
  web/learner/*.js                  the pages' scripts (dom, reasons, views, load, page, report), joined into each page
  web/stack-icons.json              each stack's logo (Simple Icons, CC0; Playwright drawn here)
  scoring.py                        marks, categories, partial, bands and passed or not (config/scoring.yml)
  new_module.py                     creates a module
  config.py                         settings layers
  rules.py                          reads config/rules.yml
.aidlc/aidlc-rules/                 AWS AI-DLC rules, for work on the checker itself (MIT-0, .aidlc/LICENSE)
.github/dependabot.yml              weekly updates of the pinned actions
.github/zizmor.yml                  accepted workflow-audit findings, with reasons
SECURITY.md                         secrets, workflow controls, what to do after a leak
.pre-commit-config.yaml             optional local checks: Gitleaks, ruff, actionlint
.gitleaks.toml                      Gitleaks rules for this repo (learner repos use config/gitleaks.toml)
.gitignore, .dockerignore, .gitattributes, .editorconfig
```

---

## 15. Maintaining the checker

Check one learner repo locally (Python 3 with PyYAML), from the `scripts/` folder:

```bash
python3 -m pip install pyyaml
```
```bash
cd scripts && python3 aidlc_check.py /path/to/learner-repo code api
```
```bash
cd scripts && MODULE=hr python3 matrix.py
```

Rebuild the scoreboards, reports, results site and trainer pages offline from the saved results (no check
runs; a learner just added to `submissions.yml` shows "no result" until the next run checks them):
```bash
mkdir -p /tmp/no-new-results && FRESH='[]' python3 scripts/scoreboard.py /tmp/no-new-results . && python3 scripts/summary.py
```

Lint the workflows and scripts, audit the workflows and scan for secrets before pushing (or once:
`pre-commit install`, see `.pre-commit-config.yaml`):
```bash
docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:latest
```
```bash
docker run --rm -v "$PWD:/repo" -w /repo ghcr.io/zizmorcore/zizmor:latest --offline .github
```
```bash
docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:v8.30.1 git /repo --no-banner
```
```bash
docker run --rm -v "$PWD:/repo" -w /repo ghcr.io/astral-sh/ruff:latest check --line-length 120 scripts
```

MegaLinter's full image is several GB; let GitHub run it rather than pulling it locally.

---

## 16. বাংলায় সংক্ষেপে

**এটা কী:** একটা public GitHub repo, যেটা প্রতিটা শিক্ষার্থীর repo নিজে নিজে চেক করে আর মডিউল ধরে scoreboard বানায়। কোনো server বা টাকা লাগে না। আপনার PC শুধু প্রথমবার push করতে লাগে।

**প্রথমবার (admin):**
1. GitHub-এ একটা **public** repo খুলুন, এই ফোল্ডার push করুন।
2. Settings → Actions → General:
   - **Allow all actions**;
   - **Read and write permissions**, তারপর Save।
3. Actions → check-all → Run workflow। সবুজ হলে setup ঠিক আছে।
4. `modules/hr/module.yml`-এ deadline বসান।
5. `modules/hr/submissions.yml`-এ শিক্ষার্থীদের লিখুন: নাম, repo, project, stack।

**প্রতি সপ্তাহে (trainer, শুধু ব্রাউজারে):**
1. Actions → new-module → Run workflow, key আর title দিন।
2. ✏️ চেপে brief আর শিক্ষার্থীর তালিকা লিখুন। সেভ করলেই চেক শুরু হবে।
3. `SCOREBOARD.md` খুলে ফল দেখুন।

**শিক্ষার্থী:**
1. `starter/` কপি করে নিজের public repo বানাবে।
2. `npx bmad-method install` চালিয়ে BMAD বসাবে।
3. BMAD দিয়ে ব্যবসার ডকুমেন্ট লিখবে: BRD, PRD, SRS, story।
4. AI-DLC দিয়ে design, ERD, কোড আর test করবে।
5. `SUBMISSION.md` ভরবে (নাম, repo, project, stack), deadline-এর আগে push করে repo link পাঠাবে।

**কোন stack-এর নাম চলে:** `SUBMISSION-FORMAT.md`-এ পুরো তালিকা আর প্রতিটা প্রজেক্টের YAML উদাহরণ আছে। শিক্ষার্থীর পাঠানো YAML অংশটা `submissions.yml`-এ কপি করলেই হবে।

**নিয়ম বদলানো:** চারটা জায়গায় করা যায়: `config/settings.conf` (সবার), GitHub Variables (commit ছাড়া), `module.yml`-এর `env:` (এক মডিউল), শিক্ষার্থীর `env:` (একজন)।

**রিপোর্ট:** scoreboard-এ নামের ওপর চাপলে পুরো রিপোর্ট: প্রতিটা stack আর ফোল্ডারে কতটা test পাস, ফেল, skip, coverage, কোন linter-এ কত error, কোন security tool কী পেল। কিছু অংশ পাস হলে 🟡 partial: যত ভাগ পাস, তত ভাগ নম্বর (৩টার ২টা linter পাস হলে Lint-এর ১৫ নম্বরের ১০)।

**ফলাফলের সাইট:** Settings → Pages → `main`, ফোল্ডার `/docs` একবার চালু করলে প্রতিটা run-এর পর সাইটটা নিজে আপডেট হয়: কে পাস করল, প্রতিটা চেকে কত নম্বর, নামে চাপলে পুরো রিপোর্ট, দলের চার্ট। light ও dark দুটোই আছে, ফোনেও চলে।

**পাস করতে যা লাগবেই (must pass):** AI-DLC ডকুমেন্ট, BMAD, lint, architecture and implementation (কোড design-এর সাথে মেলে আর প্রজেক্ট চালু হয়ে সাড়া দেয়), unit tests আর কোনো secret না থাকা (Gitleaks)। এগুলোর কোনোটায় 🟡 বা ❌ থাকলে পাস হবে না। বাকিগুলো (Trivy, Semgrep, Docker, code quality, SonarCloud) good to have: শুধু নম্বর বাড়ায়। কোনটা must, should বা good to have, কোনটায় কত নম্বর, partial কীভাবে গোনা হবে, band: সব `config/scoring.yml`-এ; কোনো module নিজের `module.yml`-এর `scoring:` অংশে বদলাতে পারে।

**দ্রুত চলে:** যার repo-তে নতুন commit নেই, তাকে আবার চেক করে না; আগের ফল থাকে। সবাইকে আবার চেক করতে Run workflow-এ `force` টিক দিন।

**নিরাপত্তা:** কোনো ফাইলে secret নেই। SonarCloud token থাকে শুধু GitHub Secrets-এ। শিক্ষার্থীর কোড এই repo বদলাতে পারে না।

**সমস্যা হলে:** [Troubleshooting](#12-troubleshooting) টেবিল দেখুন।
