# Learner guide

What you deliver, in which order, where each document goes, and how the checker judges it.
Rules for code, linting, tests and security per stack: `ENGINEERING-RULES.md`.

## 1. Two tools, two jobs

AWS AI-DLC starts and drives the project. BMAD writes the business documents inside AI-DLC's requirement and story
stages.

| Tool | Used for | Lives in |
|---|---|---|
| **AWS AI-DLC** | The project itself, from the first prompt: stages and approval gates, execution plan, architecture, data model, construction, build and test | rules in `.aidlc/aidlc-rules/`, records in `aidlc-docs/` |
| **BMAD Method** | The business documents within AI-DLC's stages: requirement analysis, BRD, PRD, SRS, personas, epics, stories with acceptance criteria | installed in `_bmad/` (or `.bmad-core/`), outputs saved in `aidlc-docs/inception/` |

### Set up BMAD (once, before you start)
```bash
npx bmad-method install
```
Run it at the repo root, choose the BMad Method module and your AI tool. Commit the folder it creates (`_bmad/` or
`.bmad-core/`): the checker looks for it. Do not edit it; the checker skips it.

### Start with AI-DLC
Point your AI assistant at `.aidlc/aidlc-rules/aws-aidlc-rules/core-workflow.md` (from `CLAUDE.md`, `AGENTS.md` or
your tool's rules file) and start the project with "Using AI-DLC, …", before any document or code. Do not edit the
rules.

- AI-DLC asks before it builds: questions go in `.md` files with `[Answer]:` lines. Answer every one.
- It stops at each stage for your approval. Approve, ask for changes, or skip a stage with a reason.
- Keep `aidlc-docs/aidlc-state.md` and `aidlc-docs/audit.md` current from the first prompt (the "Done with" column
  says AI-DLC or BMAD).
- No code before the inception documents are approved.

### BMAD inside the requirement and story stages
When AI-DLC reaches requirements analysis and user stories, write those documents with the BMAD agents, then tell
AI-DLC they are ready so it continues with workflow planning:

| Document | BMAD agent | Save as (in `aidlc-docs/`) |
|---|---|---|
| Brainstorm, research, requirement analysis | Analyst | `inception/requirements/requirements.md` |
| BRD | Analyst | `inception/requirements/brd.md` |
| PRD | PM | `inception/requirements/prd.md` |
| SRS | PM, with the Architect for interfaces | `inception/requirements/srs.md` |
| Personas | PM or UX Designer | `inception/user-stories/personas.md` |
| Epics | PO or SM (shard the PRD) | `inception/user-stories/epics.md` |
| Stories with Given/When/Then criteria | PO or SM | `inception/user-stories/stories.md` |

Point BMAD's output folder at `aidlc-docs/` when the installer asks, or move each output to the path above. The checker
also finds them in `docs/` or `_bmad-output/`, under a usual name such as `docs/02-prd.md`. Every
business document keeps its `**BMAD agent:**` line, filled with the agent you used; log each BMAD session in
`aidlc-docs/audit.md`.

## 2. Documents, in order

| # | AI-DLC stage | Document | File in `aidlc-docs/` | Done with |
|---|---|---|---|---|
| 1 | Requirements analysis | Requirement analysis | `inception/requirements/requirements.md` | BMAD Analyst |
| 2 | Requirements analysis | Clarifying questions and answers | `inception/requirements/requirement-verification-questions.md` | BMAD Analyst |
| 3 | Requirements analysis | BRD (business view) | `inception/requirements/brd.md` | BMAD Analyst |
| 4 | Requirements analysis | PRD (product view) | `inception/requirements/prd.md` | BMAD PM |
| 5 | Requirements analysis | SRS (testable requirements) | `inception/requirements/srs.md` | BMAD PM + Architect |
| 6 | User stories | Personas | `inception/user-stories/personas.md` | BMAD PM or UX Designer |
| 7 | User stories | Epics | `inception/user-stories/epics.md` | BMAD PO or SM |
| 8 | User stories | Stories with acceptance criteria | `inception/user-stories/stories.md` | BMAD PO or SM |
| 9 | Workflow planning | Execution plan | `inception/plans/execution-plan.md` | AI-DLC |
| 10 | Application design | Architecture (with diagrams) | `inception/application-design/application-design.md` | AI-DLC |
| 11 | Application design | Data model (with ERD) | `inception/application-design/data-model.md` | AI-DLC |
| 12 | Construction | Per-unit design notes | `construction/<unit>/` | AI-DLC |
| 13 | Build and test | Test plan, results, trace matrix | `construction/build-and-test/build-and-test-summary.md` | AI-DLC |

Every file starts as a template with `<…>` lines. Replace all of them: the checker fails a file that still has
template lines.

### What good looks like
- **Requirement analysis:** intent, scope in and out, stakeholders, assumptions, a requirement summary with IDs and
  priorities, risks.
- **BRD:** the business problem, measurable objectives, as-is and to-be process, business rules. No technology.
- **PRD:** vision, personas, epics and features with MoSCoW priorities, journeys, non-functional targets, release plan.
- **SRS:** "The system shall …" requirements, each with an ID, input, output and rule; interfaces; non-functional
  requirements with how each is verified; a traceability table.
- **Epics and stories:** every story is "As a …, I want …, so that …", names its epic and requirement IDs, and has
  Given/When/Then acceptance criteria, including at least one failure case.
- **Use the brief's IDs** (for example `LM-FR-06`, `LM-BR-03`) so the trainer can trace your work back to the brief.

### Diagrams
Draw diagrams as Mermaid blocks (GitHub renders them) or put an image (`.png`, `.svg`) in the same folder and link it.

Architecture (in `application-design.md`):
````markdown
```mermaid
flowchart LR
  web[Web app] --> api[REST API]
  mobile[Mobile app] --> api
  api --> db[(PostgreSQL)]
  api --> queue[[Redis queue]]
  queue --> worker[Worker: email and PDF]
```
````

Data model (in `data-model.md`):
````markdown
```mermaid
erDiagram
  EMPLOYEE ||--o{ LEAVE_REQUEST : submits
  LEAVE_TYPE ||--o{ LEAVE_REQUEST : "is of"
  EMPLOYEE {
    bigint id PK
    string name
    bigint department_id FK
  }
```
````

A sequence diagram of one important flow (`sequenceDiagram`) is expected in the API design section.

## 3. Repository must have
- `README.md` filled in (this starter's README is the template): features, stack, setup, environment variables,
  usage, tests, API documentation, structure.
- Backend projects: an OpenAPI document committed in the repo (`docs/api/openapi.yaml` or `openapi.json`), even if
  your framework also serves Swagger UI.
- `.env.example` with every setting and `CHANGE_ME` where a secret goes, never `.env`. `docker compose up` starts
  everything.
- Tests, lint configuration and a lock file for your package manager.

## 4. How the checker judges it

The trainer's checker clones this repo and checks it. Keep the repo **public** and add nothing for the checker.

| Check | Passes when |
|---|---|
| BMAD | `_bmad/` (or `.bmad-core/`) committed, once, at the top of the repo; each business document's `**BMAD agent:**` line filled |
| AI-DLC | Every file in the table above exists, there or under a usual name in `docs/`, with no template lines left; `aidlc-state.md` shows progress; `audit.md` exists; every `[Answer]:` is filled; the requirement analysis has 80+ words; the design has Architecture and Data model headings, an architecture diagram and an ERD; stories have at least 5 "As a …" stories and as many "Given …" criteria; something is recorded under `construction/`; the starter's `.gitignore` (covering `.env` and every AI tool folder) and a `.dockerignore` beside each Dockerfile or at the top of the project are kept, and no AI tool folder such as `.claude/` or `.cursor/` is committed |
| Docs | `README.md` has 150+ words and Setup, Usage and Tests sections; backend projects commit an OpenAPI document |
| Lint | Your code is clean for its language (MegaLinter) |
| Architecture and implementation | The design draws the architecture and ERD; every part you list (stack and folder) exists, has code and is named in the design; a backend keeps entry points, logic and data in their own folders or projects (`controllers`/`routes`, `services`, `repositories`/`models`); backends commit an OpenAPI file. The project runs: `docker compose up` starts every service and a published port answers, or each part's start command answers on `$PORT` (`npm start`, `php artisan serve`, `dotnet run`...); `.env` is made from your `.env.example`, with a made-up value where it says `CHANGE_ME` if the project needs one; a web or mobile part builds |
| Unit tests | Each part (stack and folder) passes with its usual command on a fresh clone, or in a second run with `.env` and your compose file's database up; coverage report written (see `ENGINEERING-RULES.md`). Your report shows tests passed, failed and skipped per part |
| Security | No secret in the git history, no high or critical vulnerable dependency, no risky code pattern |
| Docker | Optional: if you add a `Dockerfile` or `compose.yml`, it must build |
| Code quality | No serious CodeQL finding, no very complex function, little copy-paste |
| SonarCloud | Only if the trainer turned it on: the quality gate passes |

To pass, you need at least 60% of the marks and no secrets in your git history.
The AI-DLC documents, BMAD, lint, architecture and implementation, and unit tests carry most of the marks. Everything else
(Trivy, Semgrep, Docker, code quality, SonarCloud) is good to have: it raises your marks.

Results: ✅ pass, 🟡 partial (some parts, linters or tools passed: you earn that share of the item's marks), ❌ fail.
You also get a total as a percent and a band (Excellent, Good, Fair, Needs work). Open the results site your
trainer shares (or the module scoreboard) and pick your name for your full report: what you still need to pass, your
marks per check, why each failed, tests by stack, lint by linter, security by tool.
The checker re-checks your repo after every new commit.

Design track (UX-UI): also put screens, a prototype or a Figma link file in `design/`.
Service-desk track: write your process (tickets, priorities, SLAs, escalation) in `docs/`, 300+ words.

The checker runs your stack's usual test command. If yours is different, rename `Makefile.example` to `Makefile`
and put your commands under `install:` and `test:`.

## 5. Folder layout
```
_bmad/                      BMAD install (commit it, do not edit)
.aidlc/aidlc-rules/         AWS AI-DLC rules (do not edit)
aidlc-docs/                 AI-DLC records (documents only, no code)
  aidlc-state.md  audit.md
  inception/
    requirements/           requirements.md, requirement-verification-questions.md, brd.md, prd.md, srs.md
    user-stories/           personas.md, epics.md, stories.md
    plans/                  execution-plan.md
    application-design/     application-design.md, data-model.md
  construction/
    <unit>/                 per-unit design notes
    build-and-test/         build-and-test-summary.md
docs/api/openapi.yaml       backend API contract
design/                     design track only
README.md  GUIDE.md  ENGINEERING-RULES.md  SUBMISSION.md  .env.example  .gitignore  .gitattributes
.editorconfig  .pre-commit-config.yaml
```

Copy `.env.example` to `.env` for your own settings. Optional but recommended: `pip install pre-commit &&
pre-commit install` once, so `.pre-commit-config.yaml` stops a secret before it is committed.

`.gitignore` already keeps out secrets, dependencies, build output, editor files and AI assistant folders
(`.claude/`, `.cursor/`, local skills and settings). Commit `_bmad/` and `aidlc-docs/`; never commit `.env`.

## 6. Submit
1. Fill in `SUBMISSION.md`: your name, repo, project, track and stack (permitted names are listed there).
2. Tick its checklist, commit and push before the deadline.
3. Send the repo link to the trainer. The trainer adds you to the checker; your result appears on the module's
   scoreboard, with the reason for every failed check.

