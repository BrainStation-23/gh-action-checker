# GitHub Action Checker · Architecture

For people who change the checker or the app, or look after them. To use it, [README.md](README.md) is enough; the two
pictures of the parts and of a run are there.

## The parts

| Principle | Here |
|---|---|
| No server for the checks | They run on GitHub's machines. What is known lives in git |
| Nothing in learner repos | They are cloned, never written to. Learners add no workflow, token or file for the checker |
| Rules are data | Limits, stacks, marks and modules are files. A change of a rule needs no code |
| One result for each check | A check writes one small JSON file. The scoreboard is built from these files alone |
| Learner code has no power | Its jobs get a read-only token and no secret. The one job that writes runs no learner code |
| Say it and go on | A broken entry is named on the scoreboard, a repo that cannot be looked up is named in the run, and the others still run |

## Inside one run

### What starts it

| Start | When | Who is checked |
|---|---|---|
| Schedule | Off for now. Once a week, Sunday 18:00 UTC, when its two lines in `check-all.yml` are no comment any more | Every active module: new commits and new rules only |
| Push to `main` | A file in `modules/` or `config/` changed | The same |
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
  `config/rules.yml`, `config/gitleaks.toml`, `check-all.yml` and the toolchain action. A change to one of these files checks
  everyone again.
- After a `lock:` the checker's own files no longer count as new rules, so marks that were given do not move by themselves. A
  change of the entry or its settings still does, and so do `recheck`, `only` and `force`.
- `sources:` (more repos or branches of one project) are looked at the same way.
- A check that did not finish (⚠️) keeps its earlier result, if that was on the same commit with the same settings. The
  learner then gets a full check in the next run.
- `recheck` lays the new results over the saved ones and leaves the saved commit as it was, so a new commit still gets a full
  check. How to write them: [`sources`](SUBMISSION-FORMAT.md#8-several-repos-or-branches-one-project),
  [`recheck`](SUBMISSION-FORMAT.md#9-check-only-some-sections-again-recheck).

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
| AI-DLC and docs | 15 | should | `aidlc_check.py` | Every document is there and filled in, by its [usual name](#where-a-document-is-found), `[Answer]:` tags too; enough stories with Given, When, Then; a README with Setup, Usage and Tests; ignore files that cover `.env`, and no AI tool folder committed |
| BMAD | 5 | should | `aidlc_check.py` | `_bmad/` or `.bmad-core/` is in the project or at the top of its repo, and each business document names its agent |
| Lint | 10 | should | MegaLinter | No linter finds an error |
| Architecture and implementation | 15 | should | `architecture_check.py` | See below |
| Unit tests | 20 | should | the stack's own command | Every part passes, at once or in its second try, and coverage reaches `MIN_COVERAGE` |
| No secrets | 5 | must | Gitleaks | None in the history of the checked branch. Values made up for tests are left out (`config/gitleaks.toml`) |
| Dependencies and risky code | 10 | good | Trivy, Semgrep | No HIGH or CRITICAL hole that has a fix, no risky pattern |
| Code quality | 10 | good | lizard, jscpd | Few functions over 15, copied code under 5% |
| CodeQL | 5 | good | CodeQL | At most 5% of the files of each language hold an error |
| Docker | 5 | good | `docker compose`, `docker build` | The files are valid and build; a build that fails is tried once more and its reason is named. Without Docker files the item is n/a and earns 0; with `DOCKER_REQUIRED=true` it fails |

**Architecture**: the design has its headings, an architecture diagram and an ERD; every part exists and is named in it; a
backend part keeps at least `ARCHITECTURE_LAYERS_MIN` of entry points, logic and data in folders, projects (`Shop.Domain`) or
files (`leave.service.ts`) of their own, and commits an OpenAPI document. Folders of tests and documents are no layer. A
stack with `layers:` in `stacks.yml` uses its own.

**Implementation**: a compose file is started, and every service of the project's own that publishes a port must stay up and
answer (`compose_files.py`). Without one, or with one that only starts ready-made services such as a database, each part's
`run` command must answer on `$PORT` at one of `RUN_PATHS`, and a web or mobile part must build. A start cut off by the time limit
gives no result and is tried again. `.env` is made from the example the repo ships; when the project does not start and that
still says `CHANGE_ME`, it is started once more with one made-up value in every such place (`env_files.py`).

**Second try of the tests** (`second_try.py`): a part whose install or tests failed on the bare clone runs once more the way
its README tells a person to: with `.env`, and with the compose file's ready-made services (a database, a queue) up. `make
test` stops at its first failing part, so when it fails each part is also tested on its own. The better result counts.

**Why something failed** (`causes.py`, `findings.py`): a failed build, install or test names its reason, read from the output
by the signs in `config/rules.yml` (`causes`). A sign marked `ours: true` (a download server that did not answer, a full disk)
gives no result instead of a fail, and the check runs again. A security tool names what it found and where, never the secret.

**Which test command** runs: [own commands](SUBMISSION-FORMAT.md#6-own-commands). Test counts come from the tool's own output
(Jest, Vitest, pytest, dotnet test, PHPUnit, Go, Cargo, Maven, Flutter, Playwright, Cypress, Karma, xcodebuild, `node --test`),
added up when one command runs several, or from JUnit XML. Coverage is read from lcov, Cobertura, JaCoCo, Clover, OpenCover
and Go.

### Where a document is found

A document counts wherever it lies in `aidlc-docs/`, `aidlc/`, `docs/` or `_bmad-output/` (`AIDLC_DOCS_DIR`, `AIDLC_OWN_DIR`,
`DOCS_DIRS`), at the starter's path, under the starter's name, or under a usual one from `aidlc.other_names` in
`config/rules.yml`: `docs/02_Product Requirements.md` is the PRD. Epics, stories and personas may be a folder with one file each.

When an entry has `folder:`, the rest of the repo is taken away, but what a repo keeps once at its top stays: the BMAD install,
`.gitignore`, and the documents written or changed since that folder's first commit. Older ones belong to the module before;
`docs:` in the entry says otherwise. The rules are in `one_folder.py`.

The `design` and `service-desk` tracks have [fewer checks](SUBMISSION-FORMAT.md#5-tracks-other-than-code).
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
- The app reads these rules live: change `pass:` and every page follows at once. The scoreboards follow in the next run.
- `only` and `except` give an item some parts of a check. That is how BMAD and Gitleaks are items of their own.

## The lock

How to set it: [README.md](README.md#set-a-lock-date). The learner's own `lock:` wins over the module's, and both win over the
older setting `SUBMISSION_DEADLINE`. A plain day ends at 23:59:59 in `LOCK_ZONE`.

| When | What counts |
|---|---|
| Before the lock | The newest commit |
| First run after it | The last commit before it; a merge counts from when it was made |
| Later | That commit is final. A later push, a force push or a deleted repo changes nothing |

## Settings and rules

| File | Holds |
|---|---|
| `config/settings.conf` | Numbers and switches, each with its default and what it does |
| `config/stacks.yml` | For each stack: names, toolchain, install, test, run and build commands, CodeQL language, lint image, layers |
| `config/rules.yml` | AI-DLC items for each track, diagram kinds, layers, skipped folders, versions, security exit codes |
| `config/scoring.yml` | Items, marks, categories, partial, bands |
| `config/guide.yml`, `config/site/` | The learners' guide, the documents the site shows, terms and the steps of a run |

A setting has four places, and the last one wins. A misspelt name is reported, never ignored.

```mermaid
flowchart LR
  A["settings.conf"] --> B["Repo Variables"] --> C["module.yml env"] --> D["learner env"]
```

The modules use this: `env:` in their `module.yml` asks for more or fewer stories, or makes Docker a must.

## The results app

One FastAPI process answers, reads in the background and serves the built React pages. It never runs learner code.

| Part | Does | Where |
|---|---|---|
| Pages | React 19, strict TypeScript. Each page is its own bundle with its own CSS. Numbers, words and lists come from the API | `src/modules/` |
| Bar, menu, trail, dock | Finding one's way | `src/app/shell.tsx`, `menu.tsx`, `trail.tsx`, `dock.tsx` |
| First load | `index.html` knows what each page needs, so its code, styles and answers are asked for at once | `build/page-links.ts`, `public/theme.js` |
| Asking | One axios client numbers each question, limits its time and asks again what did not answer. The settings `PAGE_*` rule it | `src/lib/http.ts`, `api.ts` |
| Faults | A part that breaks costs its own card only. The card shows the number that finds it in the log | `app/support/parts.py`, `journal.py`, `src/components/ui/trouble.tsx`, `src/lib/faults.ts` |
| Loading | A page there within 140 ms shows at once. A slower one shows the shape of its own cards first | `src/app/bones.tsx`, `src/components/shapes/`, `src/lib/ink.ts` |
| Changing the page | A React transition that opens block by block | `src/lib/router.tsx`, `unfold.ts`, `pictures.ts` |
| Moving data | Numbers count, and rows, columns and cards slide to their new place. With reduced motion they only change | `src/lib/glide.ts`, `shuffle.ts`, `curve.ts`, `src/components/ui/settle.tsx` |
| Hiding people | Names, branches, commits, how many there are, and dates are blurred, and the search leaves them out. No file about people is made meanwhile | `src/lib/veil.ts`, `secrets.ts`, `src/app/hiding.tsx`, `app/shown.py` |
| Tabs | The mark of the choice and its lens of glass | `src/components/ui/segments.tsx`, `strip.tsx`, `joined.tsx`, `src/lib/glass.ts` |
| Installed app | The backend writes the manifest. A small worker keeps the frame of the page only, never an answer, so no old mark is shown | `app/web.py`, `public/sw.js`, `src/app/outage.tsx` |
| API | English or Bangla, with an ETag: an unchanged page costs a 304 | `app/api.py`, `api_*.py` |
| Site | Marks, guide, paper and documents of this repo | `app/modules/site/` |
| Activity | A bare copy of each git history: commits, languages, technologies, files, who wrote a line | `app/modules/activity/` |
| AI use | Tools, models, estimated tokens, logs, instructions followed, claims that do not match | `activity/tools.py`, `ways.py`, `logs.py`, `tokens.py`, `claims.py` |
| Growth | What stood after every commit, what came first, six measured signs | `activity/growth.py` |
| Why marks changed | Each saved check beside the one before it, and what is known to have changed | `activity/past.py`, `shifts.py`, `src/modules/past/` |
| Which commit brought it | The lines a check named, by the commit that last wrote them | `site/places.py`, `activity/origins.py`, `learner/components/Origins.tsx` |
| Code host | Runs, jobs, logs, pull requests and issues | `app/modules/host/` |
| Trainer's part | Repos with the same code, notes about learners, alerts | `app/modules/trainer/`, `activity/alike.py`, `app/doors.py` |
| My page | A learner's own result and what to fix first. Who it is stays in the browser, as saved filters do | `src/modules/me/`, `src/lib/kept.ts` |
| Reports | 13 tables (`sets/`), nine formats (`files/`), and two drawn reports, one of the group and one of a person (`digests/`) | `app/modules/reports/` |
| Results and papers | Results, question paper and instructions in six formats, and the deadline for a calendar | `app/modules/reports/documents/` |
| API page | The addresses with examples, and files for Postman, Insomnia, Bruno, `.http` and OpenAPI | `app/modules/apidoc/` |
| Search | One file that the browser looks through by itself. Written again when a source changes | `app/modules/search/`, `make index` |

Python paths are in `codes/backend/`, the others in `codes/frontend/`.

### Rules for the pages

- **Tokens.** Every colour, edge, corner and size is a token with a role, and a component names the role: `src/styles/tokens.css`.
- **No `style` attribute.** A component names a class: `hue-*` for a colour, `pc-*` and `px-*` for a place or a size out of the
  data (`src/lib/measured.ts`). Only what follows a pointer or the scrolling is placed by code. Lint refuses the rest.
- **One shape for each answer.** Closed lists are in `app/enums.py`, and `make enums` writes them for the pages. The shapes are
  in `src/lib/dto/`; `make types` holds each answer of an invented site against its shape.
- **No `:has()` from the root of the page.** It makes the browser work out the whole page again at every change.
- **Below the window** cards are measured and drawn when they come near.

### What it borrows

All of it is served by the app itself; no page asks another site for a script, a style or a font.

| Borrowed | For | Licence | Where |
|---|---|---|---|
| Liquid Glass UI 3.4 | The lens on tabs. A copy; the few changed places are named in its first line, and its speed is set in `src/lib/glass.ts` | MIT | `src/vendor/liquid-glass/` |
| `axios` | The questions of the pages to this server | MIT | `package.json` |
| `motion` | The springs of the toast, the sign of what is hidden and a refused button. Only `motion/mini` and `spring`, fetched once a page is at rest | MIT | `src/lib/springs.ts` |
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
| `alike.yml` | When code counts as the same, and from how much on a pair is worth a look |

A new technology: a line in `tech.yml`, a line with the same key under `tech` in `glossary.yml` in both languages, and its logo
as `codes/frontend/public/logos/<key>.svg` (one colour: `logos/mono/` and `mono: true`). What nobody listed still shows, with a
plain icon.

### The trainer's part

The page **For trainers** and the notes on a learner's page. The rest of the site asks for no key.

| `TRAINER_KEY` | `ALLOWED_HOSTS` | Who gets in |
|---|---|---|
| empty | empty | whoever sits at this machine |
| empty | set | nobody: the pages do not show it, and its addresses answer 404 |
| set | either | who types the key. The browser forgets it when the tab closes; 20 wrong keys a minute, then 429 |

**The same code.** Six lines in a row that two repos of a module share count, and lines that a quarter of the module has do
not: they come from a template. The repos are compared after they are read, from the copies the site has. It never changes a
mark, and alike is not the same as copied: a trainer looks at both sides and decides. The limits: `alike.yml`.

**Notes** are in one file, `trainer/notes.json` in the volume, and in no report, search or log. Nothing else holds them:
[make copies](DEPLOY.md#backup).

**Alerts** go to a chat, by mail, or both: when a check has ended, when marks fell, and when a deadline is near. They are off
until `ALERT_URL`, or `SMTP_URL` and `ALERT_MAIL`, is set. A message names no learner. `make alert` sends one to try.

### Which commit brought it

A check names files and lines: CodeQL's first five places of each rule, and what Semgrep and Gitleaks found. For the version
that was marked, `git blame` tells which commit last wrote each of these lines; changes of white space and lines moved inside
a file are looked through. A secret keeps the commit Gitleaks named. It tells where a line comes from, not when the mistake
was first made: a line that was rewritten belongs to the rewrite.

### Why marks changed

Every run commits its results, so this repo's history holds each check. The site keeps a copy of that history and compares
`modules/<module>/site.json` with the version before it. No mark is changed by this.

| Cause | When it is named |
|---|---|
| New commit | another commit was checked |
| Other branch or setting | another repo, branch or folder; or, when nothing else changed, another entry or setting |
| Marking rules | an item is worth other marks, or a part of one counts differently |
| Checker changed | a commit since this learner's last check touched the files that `scripts/state.py` lists, the settings or the module's own file |
| Checked again | none of these, and a check still ended differently |

All that changed are named together: which of them moved how many marks cannot be known. The copy is fetched when the results
here are newer than it. Without it the panels say so and the rest of the site works as before.

### How a page stays current

The reader asks the code host with an ETag and `git fetch`. A page asks the app with the ETag of its last answer, and gets the
new data or a 304.

| Who asks | How often |
|---|---|
| The reader | With `AUTO_SYNC=off`, the default: when someone asks, or while a page has **Sync** on. Then, or with `on`, not more often than `ACTIVITY_MINUTES` for git and `CODE_HOST_MINUTES` for the host |
| A page | Only while its **Sync** is on, at the pace each person picks; a hidden tab asks nothing |
| A run in progress | Every `CODE_HOST_LIVE_SECONDS`, while someone has it open |
| The button that reads the repos again | At most once every `REFRESH_SECONDS` |

GitHub answers 60 questions an hour without a token and 5,000 with a read-only `CODE_HOST_TOKEN`. Logs of jobs need the token.
At the limit the reader stops, and goes on when the hour is over.

### Health and settings

Settings are read once from the environment, and a wrong value falls back to the default: `app/settings.py`. What each one
does: `docker/.env.example`, which `make up` and `make api` copy to `docker/.env`. The health addresses, the log and the limits
of the container: [DEPLOY.md](DEPLOY.md).

`make dev` starts two containers from the same Dockerfile: the backend, and Vite in front of it. The code is mounted read-only.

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
tools/                   lint/: ESLint with SonarLint's rules, Ruff and knip; answers/: for `make types`. Never in the image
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
| `causes.py`, `findings.py`, `codeql_report.py` | Why something failed, and what a security tool, a linter or CodeQL found |
| `stack_commands.py`, `python_app.py` | The commands of `stacks.yml` filled in from the files of a part |
| `part_runs.py`, `compose_files.py` | Starting each part by itself, and which services of a compose file are the project's own |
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
| Trainer | Runs [new-module](README.md#a-module), writes `projects/*/brief.md` and `guide.yml`, gives out `starter/` and the brief, copies the lines of each `SUBMISSION.md` into `submissions.yml`. `deactivate_others` stops the daily runs of older modules; their marks stay |
| Learner | Copies `starter/` into a new public repo and follows its [guide](starter/GUIDE.md), which lists every document and where it goes; fills in `SUBMISSION.md`, pushes, reads the reasons, fixes, pushes again |

The keys in `projects:` may have other names, such as `leave`. The folders in `projects/` and each learner's `project:` must use
the same ones. `problem-statements.md` is written from `guide.yml`, never by hand.

An untouched starter never passes: its `<...>` lines fail the check until they are replaced.

## Limits

What keeps the runs and the app safe is in [SECURITY.md](SECURITY.md).

- **Public repos only.** Private ones would need a read token, a private checker and paid minutes. Not built.
- **Time.** A first run of 14 learners takes about 20 to 40 minutes. Later runs check only new commits.
- **What it cannot see.** It proves that documents exist, rules are kept and tests pass. It cannot say whether a design is good,
  and a learner can fake their own tests. Review the work too.

## Work on the checker

Some changes check everyone again: see [who is checked again](#who-is-checked-again).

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

Look at the workflows and scripts before a push, and for secrets as [SECURITY.md](SECURITY.md#before-every-push) says:

```bash
docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:latest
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
| A learner under *mistakes*, or all their jobs red at checkout | The entry or the repo's address is wrong | Look up the message in [the table](SUBMISSION-FORMAT.md#7-mistakes-the-checker-reports) |
| No test command | An unusual project | Set `stack` or `parts`, a `Makefile`, or `install:` and `test:` |
| "test count not read" | The test tool printed no summary, or the command ran no test | A command that ran no test earns nothing; a JUnit XML report brings the numbers |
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
| A code host | An entry in `hosts.yml`; for another kind of API also a file in `app/modules/host/` and one in `src/lib/host/` | a little |
| A check | A function in `checks.py`, a step in `check-all.yml`, an item in `scoring.yml` | yes |
