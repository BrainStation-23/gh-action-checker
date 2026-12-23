# GitHub Action Checker · Architecture

For people who change the checker or the app, or look after them. To use it, [README.md](README.md) is enough.

## Contents

1. [The parts](#the-parts)
2. [Inside one run](#inside-one-run)
3. [The checks](#the-checks)
4. [Marks](#marks)
5. [The lock](#the-lock)
6. [Settings and rules](#settings-and-rules)
7. [The results app](#the-results-app)
8. [Files and formats](#files-and-formats)
9. [Project structure](#project-structure)
10. [Set up the checker](#set-up-the-checker)
11. [A module from start to end](#a-module-from-start-to-end)
12. [Security and limits](#security-and-limits)
13. [Work on the checker](#work-on-the-checker)
14. [When something is wrong](#when-something-is-wrong)
15. [What to change to add something](#what-to-change-to-add-something)

## The parts

![The parts: GitHub Actions clones the learners' repos, checks them by the rules in this repo and saves the marks here; the results app reads the marks and the git history and shows them in the browser](codes/frontend/public/app.svg)

| Principle | Here |
|---|---|
| No server for the checks | They run on GitHub's machines. What is known lives in git |
| Nothing in learner repos | They are cloned, never written to. Learners add no workflow, token or file for the checker |
| Rules are data | Limits, stacks, marks and modules are files. A change of a rule needs no code |
| One result for each check | A check writes one small JSON file. The scoreboard is built from these files alone |
| Learner code has no power | Its jobs get a read-only token and no secret. The one job that writes runs no learner code |
| Say it and go on | A broken entry is named on the scoreboard, a repo that cannot be looked up is named in the run, and the others still run |

## Inside one run

![The steps: a run starts, the plan finds who has a new commit, the commit is picked, documents, tests, safety and code quality are checked side by side, and the marks are saved in this repo](codes/frontend/public/how.svg)

### What starts it

| Start | When | Who is checked |
|---|---|---|
| Schedule | 18:00 UTC each day | Every active module |
| Push to `main` | A file in `modules/` or `config/` changed | Every active module |
| By hand | Actions → check-all → Run workflow | `module` and `only` narrow it, `force` checks everyone again. With `only`, nothing is saved |

One run at a time. A new one waits for the one in progress, and GitHub keeps only the newest that waits.

### The jobs

```mermaid
flowchart LR
  P["plan"] --> S["scan"]
  P --> T["test"]
  P --> Q["codeql"]
  P --> N["sonar"]
  T -->|"coverage"| N
  S --> B["scoreboard"]
  T --> B
  Q --> B
  N --> B
```

| Job | Does | Limit | Leaves |
|---|---|---|---|
| plan | Reads modules and people, asks each repo for its newest commit without a clone, writes the job lists | 5 min | job lists |
| scan | Documents, complexity, copied code, security, lint, Docker | 45 min, 10 at once | `results-scan-<id>`, `lint-report-<id>` |
| test | Unit tests, then architecture and the start of the project. macOS for iOS | 60 min, 10 at once | `results-test-<id>`, `coverage-<id>` |
| codeql | One job for each learner and language | 60 min, 10 at once | `results-codeql-<id>-<language>` |
| sonar | SonarCloud, only with a token | 45 min, 5 at once | `results-sonar-<id>` |
| scoreboard | Joins new and saved results, writes the marks and reports, commits them | 10 min | one commit |

GitHub runs up to 20 jobs at once for a free organisation, 5 of them on macOS.

### Who is checked again

```mermaid
flowchart TB
  A["A learner's entry"] --> R{"recheck set?"}
  R -->|"yes"| T["Only the checks it names"]
  R -->|"no"| C{"New commit or new rules?"}
  C -->|"no"| K["Saved marks stay, no job"]
  C -->|"yes"| J["Every check on that commit"]
```

- **New rules** means another fingerprint: the entry, its settings, SonarCloud on or off, `scripts/*.py`, `config/stacks.yml`,
  `config/rules.yml`, `check-all.yml` and the toolchain action.
- After a `lock:` the checker's own files no longer count as new rules, so marks that were given do not move by themselves. A
  change of the entry or its settings still does, and so do `recheck`, `only` and `force`.
- `sources:` (more repos or branches of one project) are looked at the same way.
- A learner whose job did not finish (⚠️) is not saved, so the next run tries again.
- `recheck` lays the new results over the saved ones and leaves the saved commit as it was, so a new commit still gets a full
  check. How to write `recheck` and `sources`: [SUBMISSION-FORMAT.md](SUBMISSION-FORMAT.md), sections 8 and 9.

### What saves time

| Step | How |
|---|---|
| Clone | Only `scan` takes the whole history with its files, for Gitleaks and the lock; the others skip old file contents |
| Images | They download while the quick checks run |
| Lint | `LINT_FLAVOR=auto` takes the small MegaLinter image that fits the stacks |
| Packages | Cached for each learner until the lock files change |

## The checks

What each category means for passing is under [Marks](#marks).

| Item | Marks | Category | Tool | Passes when |
|---|---|---|---|---|
| AI-DLC and docs | 15 | should | `aidlc_check.py` | Every document is there and filled in, by its [usual name](#where-a-document-is-found), `[Answer]:` tags too; enough stories with Given, When, Then; a README with Setup, Usage and Tests; ignore files that cover `.env` and AI tool folders |
| BMAD | 5 | should | `aidlc_check.py` | `_bmad/` or `.bmad-core/` is in the project or at the top of its repo, and each business document names its agent |
| Lint | 10 | should | MegaLinter | No linter finds an error |
| Architecture and implementation | 15 | should | `architecture_check.py` | See below |
| Unit tests | 20 | should | the stack's own command | Every part passes, at once or in its second try, and coverage reaches `MIN_COVERAGE` |
| No secrets | 5 | must | Gitleaks | None in the history of the checked branch. Values made up for tests are left out (`config/gitleaks.toml`) |
| Dependencies and risky code | 10 | good | Trivy, Semgrep | No HIGH or CRITICAL hole that has a fix, no risky pattern |
| Code quality | 10 | good | lizard, jscpd | Few functions over 15, copied code under 5% |
| CodeQL | 5 | good | CodeQL | At most 5% of the files of each language hold an error |
| Docker | 5 | good | `docker compose`, `docker build` | The files are valid and build; a build that fails is tried once more and its reason is named. No Docker earns 0, unless `DOCKER_REQUIRED=true` |

**Architecture**: the design has its headings, an architecture diagram and an ERD; every part exists and is named in it; a
backend part keeps at least `ARCHITECTURE_LAYERS_MIN` of entry points, logic and data in folders or projects of their own
(`Shop.Api`, `Shop.Domain`) and commits an OpenAPI document. A stack with `layers:` in `stacks.yml` uses its own.

**Implementation**: a compose file is started and every service must stay up and answer. Without one, each part's `run`
command must answer on `$PORT` at one of `RUN_PATHS`, and a web or mobile part must build. A start cut off by the time limit
gives no result and is tried again. `.env` is made from the example the repo ships; when the project does not start and that
still says `CHANGE_ME`, it is started once more with one made-up value in every such place (`env_files.py`).

**Second try of the tests** (`second_try.py`): a part whose install or tests failed on the bare clone runs once more the way
its README tells a person to: with `.env`, and with the compose file's ready-made services (a database, a queue) up. `make
test` stops at its first failing part, so when it fails each part is also tested on its own. The better result counts.

**Why something failed** (`causes.py`, `findings.py`): a failed build, install or test names its reason, read from the output
by the signs in `config/rules.yml` (`causes`). A sign marked `ours: true` (a download server that did not answer, a full disk)
gives no result instead of a fail, and the check runs again. A security tool names what it found and where, never the secret.

**Which test command**: the entry's `install:` and `test:`, else the repo's `Makefile` targets of these names, else the
stack's commands. Test counts come from the tool's own output (Jest, Vitest, pytest, dotnet test, PHPUnit, Go, Cargo, Maven,
Flutter, Playwright, Cypress, Karma, xcodebuild, `node --test`), added up when one command runs several, or JUnit XML. Coverage is read from lcov, Cobertura, JaCoCo, Clover,
OpenCover and Go.

### Where a document is found

A document counts wherever it lies in `aidlc-docs/`, `aidlc/`, `docs/` or `_bmad-output/` (`AIDLC_DOCS_DIR`, `AIDLC_OWN_DIR`,
`DOCS_DIRS`), at the starter's path, under the starter's name, or under a usual one from `aidlc.other_names` in
`config/rules.yml`: `docs/02_Product Requirements.md` is the PRD. Epics, stories and personas may be a folder with one file each.

When an entry has `folder:`, the rest of the repo is taken away, but what a repo keeps once at its top stays: the BMAD install,
`.gitignore`, and the documents written or changed since that folder's first commit. Older ones belong to the module before;
`docs:` in the entry says otherwise. The rules are in `one_folder.py`.

| Track | For | Checks |
|---|---|---|
| `code` | Any stack in `config/stacks.yml` | All |
| `design` | UX and UI | Documents with files in `design/`, lint, security |
| `service-desk` | Service desk | Documents with 300 words of process in `docs/`, lint, security |

CodeQL reads no PHP and no Dart; these still get every other check. What lint covers for each stack:
[conventions-analysis.md](aidlc-docs/scoring-config-2026-12-10/conventions-analysis.md).

## Marks

All of it is in `config/scoring.yml`. A module changes any part in `scoring:` of its `module.yml`; items and categories join by
key.

| Result | Earns |
|---|---|
| ✅ pass | All marks of the item |
| 🟡 partial | The share of its parts that passed: 2 of 3 linters clean is 6.7 of 10. `partial:` can be `ratio`, `half` or `none` |
| ❌ fail, ⚠️ no result | 0 |
| n/a | 0, and it fails nobody: not in the track, no Docker, no language CodeQL reads |

- The total is always 100. Bands: Excellent from 85, Good from 70, Fair from 50, Needs work below.
- A learner **passes** with at least `pass:` percent of the marks (60), when every item of a `required` category (`must`:
  no secrets) passed in full. `should` items are listed as next to fix, `good` items only add marks.
- The app reads these rules live: change `pass:` and every page follows, with no new check. The scoreboards on the code
  host follow in the next run.
- `only` and `except` give an item some parts of a check. That is how BMAD and Gitleaks are items of their own.

## The lock

`lock:` in `module.yml`, or under one learner in `submissions.yml`. The learner's own wins, and both win over the older
setting `SUBMISSION_DEADLINE`. A plain day ends at 23:59:59 in `LOCK_ZONE` (`config/settings.conf`).

| When | What counts |
|---|---|
| Before the lock | The newest commit |
| First run after it | The last commit before it; a merge counts from when it was made |
| Later | That commit is final. A later push, a force push or a deleted repo changes nothing |

## Settings and rules

| File | Holds |
|---|---|
| `config/settings.conf` | Numbers and switches, each with a comment |
| `config/stacks.yml` | For each stack: names, toolchain, install, test, run and build commands, CodeQL language, lint image, layers |
| `config/rules.yml` | AI-DLC items for each track, diagram kinds, layers, skipped folders, versions, security exit codes |
| `config/scoring.yml` | Items, marks, categories, partial, bands |
| `config/guide.yml`, `config/site/` | The learners' guide, the documents the site shows, terms and the steps of a run |

A setting has four places, and the last one wins. A misspelt name is reported, never ignored.

```mermaid
flowchart LR
  A["settings.conf"] --> B["Repo Variables"] --> C["module.yml env"] --> D["learner env"]
```

| Setting | Default | Does |
|---|---|---|
| `TRACK_CODE` | all checks | Which checks a track runs |
| `MIN_COVERAGE` | `0` | Tests fail below this percent |
| `AIDLC_MIN_STORIES`, `AIDLC_DIAGRAMS` | `5`; `architecture,data-model` | Stories and diagrams needed |
| `BMAD_REQUIRED`, `README_MIN_WORDS` | `true`, `150` | The BMAD item needs an install; length of the README |
| `IGNORE_FILES_REQUIRED` | `true` | The documents item needs ignore files; `false` only warns |
| `GITIGNORE_MUST_COVER`, `DOCKERIGNORE_MUST_COVER`, `AI_TOOL_DIRS` | see the file | What ignore files must cover |
| `API_DOCS_STACKS` | backend stacks | Who must commit an OpenAPI document |
| `SECURITY_TOOLS`, `TRIVY_SEVERITY` | all three; `HIGH,CRITICAL` | Security tools and what fails |
| `QUALITY_TOOLS`, `COMPLEXITY_MAX`, `DUPLICATION_MAX_PERCENT`, `QUALITY_MAX_ERROR_PERCENT` | all three, `15`, `5`, `5` | Code quality; the last is the share of a language's files that may hold a CodeQL error |
| `DOCKER_REQUIRED`, `DOCKER_SMOKE`, `DOCKER_SMOKE_URL` | `false`, `false`, port 8080 | Docker needed; start it and call it |
| `RUN_APP`, `RUN_WAIT_SECONDS`, `RUN_TIMEOUT_MINUTES` | `true`, `90`, `10` | Start the project, and how long it may take |
| `RUN_PORT`, `RUN_PATHS` | `18080`; `/,/health,...` | First port tried, and the paths; any answer below 500 counts |
| `SONAR_ENABLED` | `true` | Runs only when a token is there too |

## The results app

One FastAPI process answers, reads in the background and serves the built React pages. It never runs learner code.

| Part | Does | Where |
|---|---|---|
| Pages | React 19, strict TypeScript. Each page is its own bundle with its own CSS. Numbers, words and lists come from the API | `codes/frontend/src/modules/` |
| First load | `index.html` knows what each page needs, so its code, styles and answers are asked for at once | `build/page-links.ts`, `public/theme.js` |
| Loading | A page there within 140 ms shows at once. A slower one shows the shape of its own cards first | `src/app/bones.tsx`, `src/components/shapes/`, `src/lib/ink.ts` |
| Changing the page | The menu answers the press; the page follows as a React transition and opens block by block. The browser takes a picture of the window only when a face or a row travels | `src/lib/router.tsx`, `unfold.ts`, `pictures.ts` |
| Finding one's way | The pages stand in the bar at the top, on a phone in the bar at the foot. The rest is behind Help or Menu, documents included. A trail over the page leads back, and the floating bar lists the parts of a long page | `src/app/shell.tsx`, `menu.tsx`, `trail.tsx`, `dock.tsx` |
| Tabs and choices | A track marks the choice before the page has changed, and a lens of glass goes there. What a page lets you choose first stands in one bar with the way to the page | `src/components/ui/segments.tsx`, `strip.tsx`, `joined.tsx`, `src/lib/glass.ts` |
| Colours, glass, type | Every colour, edge, corner and size is a token with a role; a component names the role | `src/styles/tokens.css`, `glass.css`, `callout.css`, `fonts.css` |
| No styles in the code | A component names a class: `hue-*` for a colour, `pc-*` and `px-*` for a place or a size out of the data, whose number goes there as a variable. Only what follows a pointer or the scrolling is placed by code. Lint refuses a `style` attribute | `src/lib/measured.ts`, `src/styles/hues.css`, `measures.css` |
| One shape for each answer | The lists of words are in `app/enums.py`, and `make enums` writes them for the pages. The shapes of the answers are in `src/lib/dto/`. `make types` lets the app answer over an invented site and holds each answer against its shape | `src/lib/dto/`, `tests/answer_types.py`, `tools/answers/` |
| Staying light | What stands below the window is measured and drawn when it comes near. No style looks into the page from its root with `:has()`: one that did had the whole page worked out again at every change | `src/lib/width.ts`, `shuffle.ts`, `dock.ts` |
| New data | Numbers count, lines bend, and rows, columns and cards slide to their new place. With reduced motion they only change | `src/lib/glide.ts`, `shuffle.ts`, `curve.ts`, `src/components/ui/settle.tsx` |
| API | English or Bangla, with an ETag: an unchanged page costs a 304 | `app/api.py`, `api_repos.py`, `api_docs.py`, `api_upkeep.py` |
| Site | Marks, guide, paper and documents of this repo | `app/modules/site/` |
| Activity | A bare copy of each git history: commits, languages, technologies, files, who wrote a line | `app/modules/activity/` |
| AI use | Tools, models, estimated tokens, logs, instructions followed, claims that do not match | `activity/tools.py`, `ways.py`, `logs.py`, `tokens.py`, `claims.py` |
| Growth | What stood after every commit, what came first, six measured signs | `activity/growth.py` |
| Code host | Runs, jobs, logs, pull requests and issues | `app/modules/host/` |
| Reports | 13 tables (`sets/`), nine formats (`files/`), and two drawn reports, one of the group and one of a person (`digests/`) | `app/modules/reports/` |
| Results and papers | The results of one learner or of many, the question paper and its instructions, in six formats, and the deadline for a calendar | `app/modules/reports/documents/` |
| API page | The addresses with examples, and files for Postman, Insomnia, Bruno, `.http` and OpenAPI | `app/modules/apidoc/` |
| Search | One file of people, projects, rules, terms, documents, files to save, API addresses and settings; the browser looks through it by itself and adds the pages, the reports and the parts of the page on screen. Written again when a source changes | `app/modules/search/`, `make index` |
| The site as an app | The backend writes the manifest in the language of the page. A small worker keeps the frame of the page only, never an answer: without a network the app says so and shows no old mark | `app/web.py`, `public/sw.js`, `src/app/outage.tsx` |

Python paths are in `codes/backend/`, the others in `codes/frontend/`.

### What it borrows

All of it is served by the app itself; no page asks another site for a script, a style or a font.

| Borrowed | For | Licence | Where |
|---|---|---|---|
| Liquid Glass UI 3.4 | The lens on tabs. A copy; the few changed places are named in its first line, and its speed is set in `src/lib/glass.ts` | MIT | `src/vendor/liquid-glass/` |
| `voice-ring`, `skullet` | The orb on the first page; the light over a loading shape | MIT | `package.json` |
| Allo, Potro Sans Bangla, MesloLGS Nerd Font | Words, Bangla and code, each cut to the signs it needs | beside each font | `src/fonts/` |
| Allo, Potro Sans Bangla, and Geist for signs they lack | The PDF, the web page and the pictures the server writes | OFL | `codes/backend/resources/fonts/` |

### What it looks for

No code changes here: a line in one of the files of `codes/backend/resources/config/`, then `make up`.

| File | Holds |
|---|---|
| `site.yml` | Name, icons, how marks are shown. `APP_NAME` in `docker/.env` wins |
| `hosts.yml` | Code hosts. GitHub is the default, `CODE_HOST=gitlab` changes it |
| `tech.yml` | What a repo can be built with, and what proves it |
| `ai-tools.yml` | AI tools and methods, and the files they leave |
| `ai-insight.yml` | How tokens are estimated, which instructions and claims are looked for |
| `ai-logs.yml` | The logs, state files and plans a method keeps, and how they are read. Only counts are kept |
| `ai-ways.yml` | The ways AI use shows in a repo, from sure to a hint, each with the command that shows it by hand |
| `activity.yml` | Which files count as the learner's own work |
| `how.yml` | The steps of the page How it works |
| `glossary.yml` | Words that explain themselves when you point at them |
| `linters.yml` | What each MegaLinter name looks at, so a page says "JavaScript · standard" |

A new technology: a line in `tech.yml`, a line with the same key under `tech` in `glossary.yml` in both languages, and its logo
as `codes/frontend/public/logos/<key>.svg` (one colour: `logos/mono/` and `mono: true`). What nobody listed still shows, with a
plain icon.

### How a page stays current

```mermaid
sequenceDiagram
  participant P as Page
  participant A as App
  participant R as Reader
  participant H as Code host
  R->>H: git fetch, and questions with an ETag
  H-->>R: what is new, or 304
  R->>A: new revision
  P->>A: ask again with the last ETag
  A-->>P: the new data, or 304
```

| Who asks | How often |
|---|---|
| The reader | With `AUTO_SYNC=off`, the default: when someone asks, or while a page has **Sync** on. Then, or with `on`, not more often than `ACTIVITY_MINUTES` for git and `CODE_HOST_MINUTES` for the host |
| A page | Only while its **Sync** is on, at the pace each person picks; a hidden tab asks nothing |
| A run in progress | Every `CODE_HOST_LIVE_SECONDS`, while someone has it open |
| The button that reads the repos again | At most once every `REFRESH_SECONDS` |

GitHub answers 60 questions an hour without a token and 5,000 with a read-only `CODE_HOST_TOKEN`. Logs of jobs need the token.
At the limit the reader stops, and goes on when the hour is over.

### Health and settings

| Address | Says |
|---|---|
| `/api/health/live` | The process answers |
| `/api/health/ready` | What it cannot work without is there; Docker asks this one |
| `/api/health` | Every part, one by one. 503 when one is down |

Settings are read once from the environment, and a wrong value falls back to the default: `app/settings.py`,
`docker/.env.example`. `make up` and `make api` copy that file to `docker/.env`, which git ignores. The container has a
read-only root, no rights, 192 MB, half a CPU and 64 processes. `make dev` starts two others from the same Dockerfile, with caps of
their own: the backend, and Vite in front of it. The code is mounted read-only. The volume holds copies only: marks are in git.

### Patterns

| Pattern | Where | Why |
|---|---|---|
| Adapter | `host/github.py`, `host/gitlab.py` | Nothing above them knows the host |
| Registry | Reports, formats, technologies, AI tools | A new one is an entry, and every page, filter and export has it |
| Ports | `app/contracts.py`, joined in `main.py` | No module imports another, so each is tested alone |
| Read-through cache | `support/kept.py` | Keys hold the commit, so nothing is out of date, and memory has a ceiling |
| Closed lists | `app/enums.py`; `make enums` writes the TypeScript copy | Both sides know the same names |

## Files and formats

```mermaid
flowchart LR
  A["modules, config"] --> B["matrix.py"] --> C["checks.py"] --> D["results files"] --> E["scoreboard.py"]
  E --> F["site.json"] --> G["The app"]
  E --> H["Scoreboards"]
  F --> I["summary.py, site_data.py"]
```

| File | What it is |
|---|---|
| `results/<id>/<check>.json` | One check: `status` (`pass`, `partial`, `fail`, `na`), `detail`, `commit`, `items` |
| An item in it | One part, linter or tool: `name`, `stack`, `status`, `passed`, `failed`, `skipped`, `coverage`, `seconds` |
| `modules/<module>/results/<id>.json` | Saved result: `fingerprint`, `asked` (the same without the checker's own files: what a lock holds on to), `head`, `sources`, `recheck`, `checks`, `lock` |
| `modules/<module>/site.json` | Rows for the app and the sites: marks, band, passed, needs, every check with its items, and the rules |
| `modules/<module>/SCOREBOARD.md`, `scoreboard.csv` | One row for each learner |
| `modules/<module>/reports/<id>.md` | Everything of one learner. Not in git |
| `trainer-reports/<module>/` | `REPORT.html`, `REPORT.md`, `learner.html`; the data of each learner in `learners/` is not in git |
| `docs/data/site.js` | Results, scoring, glossary, steps and guide for the static site |

An id is `<module>--<name>`, such as `hr--learner-one`. A name in another script adds a short hash. A SonarCloud project is
`<SONAR_PROJECT_PREFIX>_<id>`.

A scoreboard row, with invented values:

| Person | Project | Stack | Result | Lint | Tests | Vulns | Docker | Marks | Band |
|---|---|---|---|---|---|---|---|---|---|
| Learner Two | project-3 | go | ✅ passed | ✅ 10 | ✅ 20 | 🟡 5/10 | ✅ 5 | 90/100 | Excellent |
| Learner One | project-1 | php, vue | ❌ needs 60% of the marks | 🟡 6.7/10 | 🟡 10/20 | ✅ 10 | n/a | 51.7/100 | Fair |

## Project structure

```
modules/<module>/        module.yml, submissions.yml, guide.yml, projects/*/brief.md; the rest is written by a run
modules/_template/       copied for a new module
config/                  settings.conf, stacks.yml, scoring.yml, rules.yml, guide.yml, gitleaks.toml, site/
scripts/                 the checker, below
.github/workflows/       check-all.yml, new-module.yml, site.yml
.github/actions/         toolchain: installs the languages a learner needs
starter/                 what learners copy: guide, rules, document templates, AI-DLC rules, ignore files
codes/backend/           app/, resources/ (words, YAML, fonts), tests/, main.py
codes/frontend/          src/modules/ (pages), src/components/, src/styles/, build/, public/
docker/                  Dockerfile, docker-compose.yml, docker-compose.dev.yml, .env.example
tools/lint/              ESLint with SonarLint's rules, Ruff and knip, never in the image
docs/                    the earlier static site, on GitHub Pages: plain JavaScript, no build
trainer-reports/         the trainer's pages, written by summary.py; index.html at the root is their home
aidlc-docs/<change>/     requirements, plan and verification of each change
.aidlc/aidlc-rules/      AWS AI-DLC rules for work on the checker (MIT-0)
```

| Script | Does |
|---|---|
| `submissions.py`, `config.py`, `rules.py` | Read modules, people, stacks, settings and rules; name every mistake |
| `matrix.py`, `state.py` | Job lists; fingerprints, newest commits, locks, saved results |
| `checks.py` | Runs one check for one learner, and picks the commit |
| `aidlc_check.py`, `ignore_check.py`, `docker_check.py`, `architecture_check.py`, `scan_tools.py`, `sonar.py` | One kind of check each |
| `documents.py`, `one_folder.py` | Finds the documents; keeps one project's folder of a repo with several |
| `test_check.py`, `second_try.py`, `test_report.py`, `coverage.py` | Tests of each part, their second try, counts and coverage |
| `causes.py`, `findings.py` | Why something failed, and what a security or lint tool found |
| `env_files.py` | The `.env` a project needs to start |
| `scoring.py`, `scoreboard.py`, `report.py` | Marks, scoreboards, one report for each learner |
| `site_data.py` | `site.json`, `docs/data/site.js` and each `problem-statements.md` |
| `summary.py`, `report_*.py`, `web/` | The trainer's pages |
| `serve.py` | Shows these pages on this machine, with a Sync button |
| `new_module.py` | Copies the template into a new module |

`site.yml` writes the static site's data again after a change of a guide, a brief or a document. It checks nobody.

## Set up the checker

| Step | Do |
|---|---|
| 1. Repo | In your organisation, a new **public** repo without a README. Actions are free and unlimited only there |
| 2. Push | `git remote add origin https://github.com/<org>/gh-action-checker.git`, then `git push -u origin main` |
| 3. Rights | Settings → Actions → General: *Allow all actions*, and *Read and write permissions*. Leave *create and approve pull requests* off |
| 4. Try | Actions → check-all → Run workflow. It is green, and `scoreboard-bot` commits `SCOREBOARD.md` |
| 5. Static site, if wanted | Settings → Pages → *Deploy from a branch*, `main`, `/docs`. Its pages are public |
| 6. People | Fill in `modules/hr/submissions.yml` and, if wanted, `lock:` in `module.yml` |

The bot commits too, so pull before you push.

### SonarCloud, if wanted

1. At sonarcloud.io, log in with GitHub and create an organization by hand, on the free plan. Note its key.
2. **My Account → Security → Generate token**.
3. In this repo, **Settings → Secrets and variables → Actions**: the secret `SONAR_TOKEN` and the variable
   `SONAR_ORGANIZATION`.

One token covers everyone, and learners need no account. The token goes only into the scanner's container, which builds
nothing. C# needs a build, so a repo with .NET alone shows n/a. `SONAR_BUILD_DOTNET=true` builds it beside the token, at your
own risk. Without SonarCloud, CodeQL, Semgrep, Trivy, lizard and jscpd still cover bugs, holes, complexity and copied code;
only its ratings and trends are missing. It gives no marks: for that, add an item with `check: sonar` to `config/scoring.yml`.

## A module from start to end

```mermaid
flowchart LR
  A["New module"] --> B["Briefs, lock date"] --> C["Learners build and push"] --> D["Add their entries"] --> E["Marks each day"] --> F["Lock: marks are final"]
```

| Who | Does |
|---|---|
| Trainer | Runs new-module, writes `projects/*/brief.md` and `guide.yml`, gives out `starter/` and the brief, copies each `SUBMISSION.md` into `submissions.yml`. `deactivate_others` stops the daily runs of older modules; their marks stay |
| Learner | New public repo from `starter/`, `npx bmad-method install`, then AI-DLC from requirements to tests; fills in `SUBMISSION.md`, pushes, reads the reasons, fixes, pushes again |

The keys in `projects:` may have other names, such as `leave`. The folders in `projects/` and each learner's `project:` must use
the same ones. `problem-statements.md` is written from `guide.yml`, never by hand.

| What a learner's repo holds | Written with | Where |
|---|---|---|
| Requirement analysis, BRD, PRD, SRS | BMAD Analyst, PM, Architect | `aidlc-docs/inception/requirements/` |
| Personas, epics, stories | BMAD PM, PO or SM | `aidlc-docs/inception/user-stories/` |
| Execution plan | AI-DLC | `aidlc-docs/inception/plans/` |
| Architecture and data model, with diagrams | AI-DLC | `aidlc-docs/inception/application-design/` |
| Notes, build and test summary, trace matrix | AI-DLC | `aidlc-docs/construction/` |
| `aidlc-state.md`, `audit.md` | AI-DLC | `aidlc-docs/` |
| API contract, for a backend | the learner | `docs/api/openapi.yaml` |
| `README.md`, `SUBMISSION.md`, `_bmad/`, `.env.example` | the learner | the root |

An untouched starter never passes: its `<...>` lines fail the check until they are replaced.

## Security and limits

[SECURITY.md](SECURITY.md) has the details and what to do after a leak.

| Control | How |
|---|---|
| Least rights | Every job reads; only `scoreboard` writes, and it runs no learner code |
| No secret near learner code | None in `scan`, `test` and `codeql`; clones keep no credentials; `SONAR_TOKEN` goes only into its container |
| Input | Form values reach scripts as environment variables, never as shell text |
| Pinned | Actions by commit, tools by version; Dependabot brings updates, zizmor checks the workflows |
| Caches | One for each learner, so no packages cross over |
| Sync | On this machine only, and only from the site's own page. It pulls saved results and runs no learner code |
| Pictures | The browser loads GitHub pictures by user name, and shows initials when there is none |

- **Public repos only.** Private ones would need a read token, a private checker and paid minutes. Not built.
- **Time.** A first run of 14 learners takes about 20 to 40 minutes. Later runs check only new commits.
- **What it cannot see.** It proves that documents exist, rules are kept and tests pass. It cannot say whether a design is good,
  and a learner can fake their own tests. Review the work too.

## Work on the checker

A change to `scripts/*.py`, `config/stacks.yml`, `config/rules.yml` or `check-all.yml` makes the next run check everyone again,
except where the lock date has passed.

| To | Run |
|---|---|
| Check one repo's documents | `cd scripts && python3 aidlc_check.py /path/to/repo code api` (needs `pyyaml`) |
| See the job lists | `cd scripts && MODULE=hr python3 matrix.py` |
| Write the static site's data again | `python3 scripts/site_data.py` |
| Write the trainer's pages again | `python3 scripts/summary.py`; `--static` makes one file for each learner, to share |
| Open these pages | `uv run --no-project --with pyyaml python3 scripts/serve.py`, then http://127.0.0.1:8765 |
| Test the app | `make test types lint secrets` |

Build the scoreboards again from saved results, without a check:

```bash
mkdir -p /tmp/no-new-results && FRESH='[]' python3 scripts/scoreboard.py /tmp/no-new-results . && python3 scripts/summary.py
```

Look at workflows and scripts before a push (or once: `pre-commit install`):

```bash
docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:latest
docker run --rm -v "$PWD:/repo" -w /repo ghcr.io/zizmorcore/zizmor:latest --offline .github
docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:v8.30.1 git /repo --no-banner
docker run --rm -v "$PWD:/repo" -w /repo ghcr.io/astral-sh/ruff:latest check --line-length 120 scripts
```

Leave MegaLinter to GitHub: its full image is several GB.

## When something is wrong

| You see | Why | Do |
|---|---|---|
| A green run, nobody checked | Every entry has `skip: true`, or the module is not `active` | Remove `skip`, or run with `module` |
| `scoreboard` red at *Save it* | Workflows may only read | [Step 3](#set-up-the-checker): Read and write |
| Actions do not start | The organisation blocks them | Ask its owner to allow them here |
| A run was cancelled | A newer one was waiting | Look at the newest run |
| A learner was not checked again | No new commit, no new rule, or the lock has passed | `force`, or `only` with the name. After the lock that checks the final commit again, never a newer one |
| A learner under *mistakes* | Unknown stack, project or setting, or a bad link | Fix the field it names |
| All jobs of a learner red at checkout | The repo is private, renamed or gone | Make it public, or fix `repo:` |
| No test command | An unusual project | Set `stack` or `parts`, a `Makefile`, or `install:` and `test:` |
| "test count not read" | The test tool printed no summary | It still counts; a JUnit XML report brings the numbers |
| AI-DLC: template lines left | The starter is not filled in | Replace every `<...>` line |
| AI-DLC: BMAD not installed | `_bmad/` is not committed | `npx bmad-method install`, then commit it |
| AI-DLC: the documents at the top are older than the folder | They were written for the module before | Write this project's, or `docs: aidlc-docs` in the entry if they are its own |
| AI-DLC: ignore files | One is missing, or an AI tool folder is committed | Copy the starter's files, then `git rm -r --cached .claude` |
| A secret was found | It was committed once | Change the secret; deleting the file is not enough |
| `git push` rejected | The bot committed | `git pull --rebase`, then push |
| `git pull` refused for `site.js`, `site.json` or a scoreboard | They were written again here | `git stash`, then `git pull --ff-only` |

A red job has its full log under Actions → check-all. For the app on a server: [DEPLOY.md](DEPLOY.md).

## What to change to add something

| To add | Change | Code |
|---|---|---|
| A module, person, project or stack | [README.md](README.md#add-something) | no |
| A rule or a limit | `config/settings.conf`, a repo Variable, or `env:` | no |
| A needed document | `AIDLC_FILES_*`, `BMAD_FILES`, `AIDLC_DIAGRAMS`, `README_SECTIONS` | no |
| A technology, AI tool, way or term | A line in `tech.yml`, `ai-tools.yml`, `ai-ways.yml` or `glossary.yml` | no |
| A page setting, retry or limit of the app | A line in `docker/.env` | no |
| A track | `TRACK_<NAME>`, and its documents in `aidlc_check.py` when they differ | a little |
| A report or a file format | An entry in `reports/sets/` or `reports/files/` | a little |
| A code host | A class in `app/modules/host/` and an entry in `hosts.yml` | a little |
| A check | A function in `checks.py`, a step in `check-all.yml`, an item in `scoring.yml` | yes |
