# LND submission checker

One public GitHub repo that checks every learner's project, module after module. Each module (HR this week,
another module later) has three project sets; each learner picks one and works in their own **public** repo in
any stack. The checker clones those repos (nothing is added to them), runs the same checks on all of them and
writes a scoreboard per module. Everything runs on free GitHub-hosted runners: no server, no account, no token,
and your own computer is only needed once, to push this folder. After that everything is done in the browser.

```
modules/hr/                         ← one folder per module
  module.yml        title, week, active, the 3 project sets, module rules (deadline)
  projects/project-1..3/brief.md    what each project set must build
  submissions.yml   the learners: name, repo, project, track, stack
        │
        │  Actions → check-all → Run workflow  (or daily for active modules)
        ▼
┌──────────────────── for each learner, in parallel ─────────────────────┐
│ scan     AI-DLC records · lint · security · Docker build ·             │
│          complexity · duplication                                      │
│ test     install + unit tests + coverage %   (macOS for iOS)           │
│ codeql   bugs and risky code, one job per language                     │
│ sonar    SonarCloud quality gate (optional, needs a token)             │
└────────────────────────────────────────────────────────────────────────┘
        ▼
modules/hr/SCOREBOARD.md + scoreboard.csv      SCOREBOARD.md (index of all modules)
```

## What is checked

| Check | Tool | Passes when |
|---|---|---|
| AI-DLC, BMAD and docs | `scripts/aidlc_check.py` | BMAD installed (`_bmad/` or `.bmad-core/`) and every business document (requirement analysis, BRD, PRD, SRS, personas, epics, stories) names its BMAD agent; AWS AI-DLC records exist and are filled in (no starter template lines): requirement analysis, BRD, PRD, SRS, personas, epics, stories, execution plan, application design, data model, build-and-test summary; `aidlc-state.md` shows progress; `audit.md`; every `[Answer]:` filled; **Architecture** and **Data model** headings; an architecture diagram and an ERD (Mermaid or image); 5+ stories each with a Given/When/Then criterion; `README.md` with 150+ words and Setup, Usage and Tests sections; backend stacks commit an OpenAPI document |
| Lint | MegaLinter | No lint errors in any language it finds |
| Unit tests | the stack's own test command | Tests pass; line coverage is measured (fails below `MIN_COVERAGE` if set) |
| Security | Gitleaks, Trivy, Semgrep | No secret in history, no fixable HIGH/CRITICAL dependency or Docker issue, no risky code pattern |
| Docker | docker compose, docker build | Dockerized repos: compose file valid and builds (optionally starts and a URL answers). Repos without Docker show "no Docker" and lose nothing, unless `DOCKER_REQUIRED=true` |
| Code quality | CodeQL, lizard, jscpd | No CodeQL errors; few functions above complexity 15; duplication under 5% |
| SonarCloud (optional) | SonarCloud | The quality gate passes; bugs, smells, coverage, duplication and A–E ratings are listed |

Score = checks passed / checks that apply. "n/a" (not part of the track, no Docker, SonarCloud off) never
counts against anyone.

### SonarQube compared

| | SonarCloud | This checker without SonarCloud |
|---|---|---|
| Account or token | needed | none |
| Bugs, security | yes | CodeQL, Semgrep |
| Vulnerable dependencies, leaked secrets | limited | Trivy, Gitleaks |
| Code smells | strong | CodeQL quality queries, MegaLinter |
| Complexity, duplication, coverage | yes | lizard, jscpd, `scripts/coverage.py` |
| A–E ratings, dashboard, trend graphs | yes | no (scoreboard table; history in git) |
| AI-DLC, Docker, all learners in one table | no | yes |
| Is the architecture or DB design *good*? | no | no; the checker only makes sure both are written down |

Turn SonarCloud on as well to get both (see below).

### Tracks

| Track | For | Checks |
|---|---|---|
| `code` | Node, React, Vue, Angular, React Native, .NET, PHP, Go, Rust, Python, Java, Kotlin, Android, iOS, Flutter, Playwright, Cypress | all |
| `design` | UX-UI | AI-DLC (+ files in `design/`), lint, security |
| `service-desk` | Service Desk | AI-DLC (+ 300 words of process docs in `docs/`), lint, security |

### Stacks

`config/stacks.yml` gives each stack its toolchain, install and test command, CodeQL language and runner.
Everyday names work (`.NET`, `C#`, `Vue.js`, `golang`, `swift`, `dart`, `automation` …). CodeQL has no PHP or
Dart; those still get lint, security, complexity, duplication and (optionally) SonarCloud. A repo with several
apps in folders lists them with `parts:`.

Which test commands run, first match wins:
1. `install:` / `test:` in the learner's entry
2. the repo's own `Makefile` (`install`, `test`)
3. the stack's commands in `config/stacks.yml`, run in each part's folder

## Setup (once, about 10 minutes)

1. Create a free GitHub organisation (or use your account) and a **public** repo, e.g. `lnd-checker`.
2. Push this folder:
   ```bash
   git remote add origin https://github.com/<org>/lnd-checker.git
   git add -A && git commit -m "chore: first version" && git push -u origin main
   ```
3. Repo Settings → Actions → General → Workflow permissions → **Read and write** (to save the scoreboards).
4. Write the three briefs in `modules/hr/projects/project-*/brief.md`, list the learners in
   `modules/hr/submissions.yml` (delete the samples), push.
5. Actions → **check-all** → Run workflow. Then open `SCOREBOARD.md`.

Give learners the `starter/` folder and their brief. It holds:
- the AWS AI-DLC rules (`.aidlc/aidlc-rules/`, v0.1.8, without LND-only extensions);
- `aidlc-docs/` templates for every document: requirement analysis, BRD, PRD, SRS, personas, epics, stories with
  acceptance criteria, execution plan, architecture and data model (with diagram examples), build-and-test summary;
- `GUIDE.md`: BMAD for the business documents, AWS AI-DLC for the structure and technical stages; what to
  deliver in which stage, where, and how the checker judges it;
- `ENGINEERING-RULES.md`: clean code, API, tests, security and git rules, and per stack the linter, formatter, test
  framework, coverage report, dependency audit and OpenAPI tool;
- `README.md`: the project README template; `.gitignore` for every supported stack; `Makefile.example`.

The checker never lints `.aidlc/`, `aidlc-docs/`, `GUIDE.md` or `ENGINEERING-RULES.md`. Template files fail until
filled in, so an untouched starter never passes.

## Every module (each week)

In the browser: **Actions → new-module → Run workflow**, fill in key (`sales`), title (`Sales module`), week,
number of project sets (3) and whether to stop the daily check of earlier modules. It commits the new module and
links the files to fill in on the run page. Or on a computer:

```bash
python3 scripts/new_module.py sales "Sales module" --week "Week 2" --deactivate-others
```

Either way this creates `modules/sales/` with `module.yml`, three project briefs and an empty `submissions.yml`;
`--deactivate-others` stops the daily run for earlier modules (their scoreboards stay). Then write the briefs and
list the learners (GitHub's ✏️ edit button is enough). Saving a file under `modules/` starts a check by itself. Rename the project keys in `module.yml` if you like (`leave`, `payroll` …); learners'
`project:` must use the same keys. `--projects 4` makes four sets instead of three.

Run one module: Run workflow → `module` = `sales`. One learner: `only` = their name.

## The learner list

`modules/<module>/submissions.yml`:

```yaml
submissions:
  - name: Learner One
    repo: learner-one/hr-leave          # or https://github.com/learner-one/hr-leave
    project: project-1                  # a key from module.yml
    track: code                         # code | design | service-desk
    parts:                              # two apps in one repo
      - { path: api, stack: dotnet }
      - { path: web, stack: angular }
  - name: Learner Two
    repo: learner-two/hr-payroll
    project: project-2
    stack: vue                          # one app at the root
    env: { MIN_COVERAGE: "60" }         # a rule for this learner only
  - name: Learner Three
    repo: learner-three/hr-ux
    project: project-3
    track: design
    stack: static
```

Other fields: `ref` (branch or tag), `install` / `test` (own commands), `skip: true`. Mistakes (unknown stack,
project or setting, bad repo link) are listed on the scoreboard; the other learners still run.

## Change the rules (env-wise)

Every rule is a setting in `config/checker.env` with its default. Later wins:

1. `config/checker.env`: everyone, kept in git
2. Repo **Settings → Secrets and variables → Actions → Variables**, same name: everyone, no commit needed
3. `env:` in `modules/<module>/module.yml`: one module (e.g. its `SUBMISSION_DEADLINE`)
4. `env:` in a learner's entry: one learner

Examples: `MIN_COVERAGE=70` · `COMPLEXITY_MAX=10` · `DUPLICATION_MAX_PERCENT=3` · `TRIVY_SEVERITY=CRITICAL` ·
`DOCKER_REQUIRED=true` · `DOCKER_SMOKE=true` with `DOCKER_SMOKE_URL=http://localhost:8000/health` ·
`QUALITY_TOOLS=codeql` · `TRACK_DESIGN=aidlc,security` · `LINT_FLAVOR=cupcake` (smaller, faster) ·
`SUBMISSION_DEADLINE=2026-12-20T18:00:00+06:00` (checks each repo's last commit before it).
A misspelt setting name is reported, not ignored. To support a new stack, add it to `config/stacks.yml`.

## SonarCloud (optional)

Off until you add a token. One free account and one token cover all learners and modules:

1. sonarcloud.io → **Log in with GitHub** (your own account is enough; an organisation works too).
2. **+ → Create new organization → create one manually**, free plan. Note its **key**.
3. **My Account → Security → Generate token**.
4. In this repo: Settings → Secrets and variables → Actions → **Secrets** `SONAR_TOKEN` = the token;
   **Variables** `SONAR_ORGANIZATION` = the key.

Each learner then gets a public SonarCloud project `lnd_<module>--<learner>` (created automatically) and a
SonarCloud column with the gate, the main measures and a link. Learners need no account.

The token stays away from learner code: the scanner runs in its own container and builds nothing. C# needs a
build, so .NET-only repos show n/a (CodeQL still checks C#); `SONAR_BUILD_DOTNET=true` builds .NET next to the
token (kept out of the build's environment), at your own risk. `SONAR_ENABLED=false` turns it off.

## Results

- `SCOREBOARD.md`: every module with learners, average score and how many pass everything.
- `modules/<module>/SCOREBOARD.md`: one row per learner (✅ / ❌ / ⚠️ no result / n/a), coverage, score, the
  commit checked, and a details section with the reason behind every result. `scoreboard.csv` for a spreadsheet.
- The run page (Actions → check-all → a run) shows each job; open a red one for the full log. Lint reports are
  attached as `lint-report-<learner>`.

## Limits and cautions

- Public repos only. Private learner repos would need a read token, a private checker repo (or the logs would
  show their code) and Actions minutes (2,000 a month free); CodeQL and SonarCloud are not free on private code.
  Not built yet.
- Up to 20 jobs run at once (5 on macOS), so a full run of 14 learners takes a while.
- The checker runs learners' code in jobs with a read-only token and no secrets, so they cannot change this repo.
  A learner who wants to cheat could still fake their own result, as in any test they control.
- Verified locally: module and learner reading, settings layers, per-module deadline, AI-DLC check, tests with
  coverage, complexity, duplication, Gitleaks, Docker (none, required, Dockerfile, compose with smoke test,
  broken compose), CodeQL result reading, SonarCloud on/off paths, scoreboards, `new_module.py`; workflow linted
  with actionlint. First exercised on GitHub by the first real run: MegaLinter, Trivy, Semgrep, CodeQL itself,
  the SonarCloud API and scanner, macOS and the toolchains.

## Files

```
modules/<key>/module.yml           title, week, active, project sets, module rules
modules/<key>/projects/*/brief.md  the project briefs
modules/<key>/submissions.yml      the learners
modules/<key>/SCOREBOARD.md        that module's results (+ scoreboard.csv)
modules/_template/                 copied by new_module.py
SCOREBOARD.md                      index of all modules
config/checker.env                 every rule and its default
config/stacks.yml                  per stack: tools, commands, CodeQL language, runner
starter/                           what learners copy into their repo (AI-DLC rules and layout, .gitignore, README)
.aidlc/aidlc-rules/                AWS AI-DLC rules v0.1.8, for work on this checker itself
.github/workflows/check-all.yml    the checks
.github/workflows/new-module.yml   creates a module from the browser
.github/actions/toolchain          installs Node/.NET/PHP/Go/Rust/Python/Java/Flutter as needed
scripts/submissions.py             reads modules, learners, settings, stacks
scripts/matrix.py                  learners → job lists
scripts/checks.py                  runs one check for one learner (+ deadline, setting helpers)
scripts/aidlc_check.py             AWS AI-DLC records
scripts/docker_check.py            Docker files valid, build, optional start and URL check
scripts/sonar.py                   optional SonarCloud project, scan, gate, measures
scripts/coverage.py                reads lcov, Cobertura, JaCoCo, Clover, OpenCover, Go coverage
scripts/scoreboard.py              results → scoreboards
scripts/new_module.py              creates a module
scripts/config.py                  settings layers
```

## বাংলায় সংক্ষেপে

```
প্রথমবার:
১. GitHub-এ একটা public repo খুলে এই ফোল্ডার push করুন
২. Settings → Actions → Workflow permissions → Read and write
৩. modules/hr/projects/-এ ৩টা প্রজেক্টের brief লিখুন
৪. modules/hr/submissions.yml-এ শিক্ষার্থীদের নাম, repo, project, track, stack লিখুন
৫. Actions → check-all → Run workflow → SCOREBOARD.md দেখুন

প্রতি সপ্তাহে নতুন মডিউল (ব্রাউজারেই, PC লাগবে না):
   Actions → new-module → Run workflow → key (sales), title, week লিখে Run চাপুন
   → modules/sales/ তৈরি হবে (৩টা প্রজেক্ট সেট)
   → GitHub-এ ✏️ চেপে brief আর submissions.yml লিখুন → সেভ করলেই চেক শুরু হবে
```
- আপনার PC শুধু প্রথমবার ফোল্ডার push করতে লাগবে। এরপর সব চেক GitHub-এর ফ্রি কম্পিউটারে চলে, PC বন্ধ থাকলেও।
- প্রতিটা মডিউলের scoreboard আলাদা থাকে। আগের মডিউলের ফল মুছে যায় না।
- শিক্ষার্থীদের `starter/` ফোল্ডার আর তাদের brief দিন। তাদের repo public রাখতে হবে, checker-এর জন্য কিছু বসাতে হবে না।
- starter-এ আছে: AWS AI-DLC rules, সব ডকুমেন্টের টেমপ্লেট (BRD, PRD, SRS, epic, story আর acceptance criteria,
  architecture আর ERD diagram), `GUIDE.md` (কী কোথায় জমা দেবে), `ENGINEERING-RULES.md` (stack অনুযায়ী lint, test,
  coverage, security, OpenAPI)। টেমপ্লেট না ভরলে AI-DLC চেক fail করে।
- ব্যবসার ডকুমেন্ট (requirement analysis, BRD, PRD, SRS, epic, story) BMAD agent দিয়ে, আর প্রজেক্টের গঠন,
  design, কোড আর test AWS AI-DLC দিয়ে। repo-তে `_bmad/` থাকতে হবে, প্রতিটা ব্যবসার ডকুমেন্টে কোন BMAD agent ব্যবহার হলো লেখা থাকবে।
- নিয়ম বদলাতে চাইলে চারটা জায়গা আছে: `config/checker.env` (সবার জন্য), GitHub Variables, `module.yml`-এর `env:` (এক মডিউলের জন্য), শিক্ষার্থীর `env:` (একজনের জন্য)।
- SonarCloud ঐচ্ছিক: `SONAR_TOKEN` secret আর `SONAR_ORGANIZATION` variable দিলে চালু হয়।
