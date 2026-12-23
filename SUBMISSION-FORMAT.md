# Submission format

How a learner hands in a project, and exactly what goes into the module's `submissions.yml`. Learners fill in
`SUBMISSION.md` in their own repo (it comes with `starter/`); the trainer copies its YAML block into
`modules/<module>/submissions.yml`.

```mermaid
flowchart LR
  A["Learner fills SUBMISSION.md<br/>in their repo"] --> B["Sends the repo link<br/>to the trainer"]
  B --> C["Trainer copies the YAML block<br/>into submissions.yml"]
  C --> D["Saving starts a check;<br/>mistakes show on the scoreboard"]
```

## Contents

1. [The entry, field by field](#1-the-entry-field-by-field)
2. [Permitted stack names](#2-permitted-stack-names)
3. [Which projects need what](#3-which-projects-need-what)
4. [Examples by project and stack](#4-examples-by-project-and-stack)
5. [Tracks other than code](#5-tracks-other-than-code)
6. [Own commands](#6-own-commands)
7. [Mistakes the checker reports](#7-mistakes-the-checker-reports)
8. [Several repos or branches, one project](#8-several-repos-or-branches-one-project)
9. [Check only some sections again (recheck)](#9-check-only-some-sections-again-recheck)
10. [Two modules in one repo (`ref`, `folder`)](#10-two-modules-in-one-repo-ref-folder)

---

## 1. The entry, field by field

```yaml
  - name: Learner One                 # required
    repo: learner-one/hr-leave        # required, public
    project: project-1                # required: project-1 | project-2 | project-3
    track: code                       # code | design | service-desk (default code)
    stack: node                       # one app at the repo root ...
    # parts:                          # ... or several apps in folders (instead of stack)
    #   - { path: api, stack: dotnet }
    #   - { path: web, stack: angular }
    # ref: main                       # branch or tag, if not the default branch
```

| Field | Required | Allowed values | Notes |
|---|---|---|---|
| `name` | yes | any text, Bangla allowed | Shown on the scoreboard; unique within the module |
| `repo` | yes | `owner/name` or `https://github.com/owner/name` | Must be **public** |
| `project` | yes | a key from the module's `module.yml` | HR and CRM: `project-1`, `project-2`, `project-3` |
| `track` | no | `code`, `design`, `service-desk` | Default `code` |
| `stack` | code track, one app | one name from [the list](#2-permitted-stack-names), or a list `[node, react]` | The app is at the repo root |
| `parts` | code track, several apps | list of `{ path, stack }` | `path` is the folder from the repo root, or from `folder` |
| `ref` | no | branch or tag | Default: the repo's default branch. A second module in the same repo names its branch here |
| `folder` | no | a folder of the repo | Only this folder is checked, as if it were the whole repo: for a repo that holds two modules ([section 10](#10-two-modules-in-one-repo-ref-folder)) |
| `docs` | no | `aidlc-docs`, `docs`, or a folder in one | Trainer only, with `folder`: the documents at the top of the repo that are this project's, whatever their age |
| `sources` | no | list of `{ folder, repo, ref }` | Other repos or branches of the same project ([section 8](#8-several-repos-or-branches-one-project)) |
| `recheck` | no | `true`, a list `[lint, test]`, or `{ lint: true, test: false }` | Trainer only: the next run checks just these ([section 9](#9-check-only-some-sections-again-recheck)) |
| `install`, `test` | no | shell commands | Replace the automatic commands ([own commands](#6-own-commands)) |
| `env` | no | settings from `config/settings.conf` | Trainer only: an exception for one learner |
| `lock` | no | a day or a time, e.g. `2026-12-20` | Trainer only: later commits never count or change the result. Wins over the module's own `lock` |
| `skip` | no | `true` | Trainer only: leaves the entry out |

Rules:
- Use **two spaces** for indentation, never tabs. Each entry starts with `  - name:`.
- Use `stack` **or** `parts`, not both. With `parts`, each folder must exist in the repo.
- Stack names are case-insensitive; spaces become dashes (`React Native` = `react-native`).

---

## 2. Permitted stack names

Write the **name** or any of its **other accepted spellings**. Anything else is reported as `unknown stack`.

| Name | Other accepted spellings | Use for | CodeQL | Needs OpenAPI | Runs on |
|---|---|---|---|---|---|
| `node` | `nodejs`, `node.js`, `javascript`, `typescript`, `express`, `nestjs`, `nest.js` | Node.js back end | yes | yes | Ubuntu |
| `react` | `reactjs`, `react.js`, `next`, `nextjs`, `next.js` | React web app | yes | no | Ubuntu |
| `vue` | `vuejs`, `vue.js`, `nuxt`, `nuxtjs`, `nuxt.js` | Vue web app | yes | no | Ubuntu |
| `angular` | `angularjs` | Angular web app | yes | no | Ubuntu |
| `react-native` | `reactnative`, `rn`, `expo` | React Native or Expo mobile app | yes | no | Ubuntu |
| `dotnet` | `.net`, `net`, `c#`, `csharp`, `asp.net`, `aspnet`, `.net-core`, `dotnet-core`, `asp.net-core` | .NET back end | yes | yes | Ubuntu |
| `php` | `laravel`, `symfony` | PHP back end | no (other checks run) | yes | Ubuntu |
| `go` | `golang` | Go back end | yes | yes | Ubuntu |
| `rust` | `cargo` | Rust back end | yes | yes | Ubuntu |
| `python` | `django`, `flask`, `fastapi` | Python back end | yes | yes | Ubuntu |
| `java` | `spring`, `springboot`, `spring-boot`, `maven`, `gradle` | Java back end | yes | yes | Ubuntu |
| `kotlin` | — | Kotlin back end (Gradle) | yes | yes | Ubuntu |
| `android` | `android-native` | Native Android app | yes | no | Ubuntu |
| `ios` | `swift`, `ios-native`, `swiftui` | Native iOS app | yes | no | macOS |
| `flutter` | `dart` | Flutter mobile app | no (other checks run) | no | Ubuntu |
| `playwright` | `automation`, `automation-testing`, `e2e` | QA automation with Playwright | yes | no | Ubuntu |
| `cypress` | — | QA automation with Cypress | yes | no | Ubuntu |
| `static` | `html`, `css`, `ui`, `ux`, `ux-ui`, `figma`, `alpinejs`, `alpine`, `htmx` | Plain HTML/CSS, no-build front ends (Alpine.js, htmx), design work | yes | no | Ubuntu |

"Needs OpenAPI": the repo must commit an OpenAPI document (a file named like `openapi`, `swagger` or
`api-docs`, for example `docs/api/openapi.yaml`). The list comes from `API_DOCS_STACKS` in `config/settings.conf`.

What runs for each stack (install and test commands, coverage report) is in `config/stacks.yml`. A stack that
is not listed can be added there by the trainer.

---

## 3. Which projects need what

| Module | Project | Must include | Typical shape |
|---|---|---|---|
| HR | `project-1` Leave Management | Back end with REST API and database; a simple web page is optional | `stack: node` or `parts: api + web` |
| HR | `project-2` Recruitment | Back end with REST API and database; public job pages and an HR screen | `parts: api + web` |
| HR | `project-3` Fleet Management | Back end with REST API, versioned mobile API, rules and letters; **no app** | `stack: go` (or any back end) |
| CRM | `project-1` Leads and Pipeline | Back end with REST API and database, with pages for the leads and their steps | `parts: api + web` |
| CRM | `project-2` Sales Follow-ups | Back end with REST API and database, with pages for the calls to make | `parts: api + web` |
| CRM | `project-3` Quotations | Back end with REST API and database, with pages for the deals and quotations | `parts: api + web` |

Every code project also needs (checked automatically): BMAD installed, the documents filled in, `README.md`, tests, and
an OpenAPI document for the back end. A document counts in `aidlc-docs/`, `docs/` or `_bmad-output/`, at the starter's path
or under a usual name such as `docs/02-prd.md` (`aidlc.other_names` in `config/rules.yml`).

---

## 4. Examples by project and stack

**Project 1, one Node.js app at the root**
```yaml
  - name: Learner One
    repo: learner-one/hr-leave
    project: project-1
    stack: node
```

**Project 1, Laravel API with a Vue page in folders**
```yaml
  - name: Learner Two
    repo: learner-two/hr-leave
    project: project-1
    parts:
      - { path: api, stack: laravel }
      - { path: web, stack: vue }
```

**Project 2, ASP.NET Core API with an Angular front end**
```yaml
  - name: Learner Three
    repo: https://github.com/learner-three/hr-recruitment
    project: project-2
    parts:
      - { path: backend, stack: dotnet }
      - { path: frontend, stack: angular }
```

**Project 2, Django API with a Next.js front end, on a branch**
```yaml
  - name: Learner Four
    repo: learner-four/recruitment
    project: project-2
    ref: submission
    parts:
      - { path: server, stack: django }
      - { path: client, stack: nextjs }
```

**Project 3, Go API only**
```yaml
  - name: Learner Five
    repo: learner-five/hr-fleet
    project: project-3
    stack: golang
```

**Project 3, Spring Boot API with Playwright API tests in a folder**
```yaml
  - name: Learner Six
    repo: learner-six/fleet-platform
    project: project-3
    parts:
      - { path: ., stack: spring-boot }
      - { path: e2e, stack: playwright }
```

---

## 5. Tracks other than code

| Track | For | Instead of a stack | Checks |
|---|---|---|---|
| `design` | UX-UI | Design files in `design/` (exports, links, notes); `stack: static` | AI-DLC documents, lint, security |
| `service-desk` | Service desk | At least 300 words of process documents in `docs/` | AI-DLC documents, lint, security |

```yaml
  - name: Learner Seven
    repo: learner-seven/hr-leave-ux
    project: project-1
    track: design
    stack: static

  - name: Learner Eight
    repo: learner-eight/hr-service-desk
    project: project-2
    track: service-desk
```

---

## 6. Own commands

The checker picks the test command in this order:
1. `install:` and `test:` in the entry;
2. `make install` and `make test`, if the repo has a `Makefile` with those targets (see `starter/Makefile.example`);
3. the stack's defaults in `config/stacks.yml`, run in each part's folder.

A part whose install or tests fail runs once more with `.env` made from `.env.example` and the compose file's ready-made
services (a database) up. When `make test` fails, each part is also tested on its own. The better result counts.

A `Makefile` in the repo is the cleanest option. Use `install:`/`test:` only when there is none:

```yaml
  - name: Learner Nine
    repo: learner-nine/hr-leave
    project: project-1
    stack: node
    install: cd api && npm ci
    test: cd api && npm run test:coverage
```

---

## 7. Mistakes the checker reports

Shown in the *Entries with mistakes* section of the module scoreboard. The other learners still run.

| Message | Cause | Fix |
|---|---|---|
| `name is missing` | No `name:` | Add a name |
| `repo must be owner/name or a github.com link` | Typo, or a link to another site | Use `owner/name` |
| `project 'x' is not one of project-1, project-2, project-3` | Wrong key | Use a key from `module.yml` |
| `track 'x' is unknown` | Misspelt track | `code`, `design` or `service-desk` |
| `unknown stack 'x'` | Name not in [the list](#2-permitted-stack-names) | Use a permitted name, or ask the trainer to add it |
| `a code track needs stack:, parts: or test:` | Code track with nothing to run | Add `stack:` or `parts:` |
| `env X is not a setting` | Misspelt setting name | Use a name from `config/settings.conf` |
| All jobs red at checkout | Repo private, renamed or deleted | Make it public, or fix `repo:` |
| `sources: folder 'x' must be a folder inside the repo` | Empty folder, `.`, a leading `/` or `..` | Use a plain folder name such as `web` |
| `sources: folder 'x' is used twice` | Two sources in one folder | Give each its own folder |
| `docs 'x' must be aidlc-docs or ...` | A folder the checker does not read documents from | Use a folder from the message, or one inside it |
| `recheck: 'x' is not one of ...` | Misspelt check, or one the track does not run | Use a name from the message |
| Step *Other repos and branches* red | A `sources:` repo is private or the branch does not exist | Make it public, or fix `repo:`/`ref:` |

---

## 8. Several repos or branches, one project

When a project lives in more than one repo, or in more than one branch of one repo, list the others under
`sources:`. Each is cloned into its own folder of the checked tree, at its own latest commit (or the last one
before `SUBMISSION_DEADLINE`), and then every check reads the whole tree as one project. `repo:` stays the main
repo: its root holds the AI-DLC docs and the architecture document.

```yaml
  - name: Learner Two
    repo: learner-two/hr-leave              # main repo: docs and the API
    project: project-2
    sources:
      - { folder: web, repo: learner-two/hr-leave-web }       # another repo, default branch
      - { folder: mobile, ref: mobile-app }                   # the same repo, another branch
      - { folder: reports, repo: learner-two/hr-reports, ref: develop }
    parts:
      - { path: api, stack: dotnet }
      - { path: web, stack: angular }
      - { path: mobile, stack: flutter }
      - { path: reports/src, stack: python }
```

- `folder` (required): where it goes, from the main repo's root. A folder the main repo already has is replaced.
- `repo` (default: the main repo) and `ref` (default: that repo's default branch).
- A new commit in any of them makes the next run check the learner again.
- Secrets: Gitleaks reads each source's own history too, shown as `gitleaks (web)`.
- Each source must be public, like the main repo.

---

## 9. Check only some sections again (recheck)

A full check of everyone takes a long time. To check only some learners, and only some sections of each, add
`recheck:` to those entries and push:

```yaml
  - name: Learner One
    repo: learner-one/hr-leave
    project: project-1
    stack: node
    recheck: [lint, test, architecture]

  - name: Learner Two
    repo: learner-two/hr-leave
    project: project-2
    stack: dotnet
    recheck: [aidlc, security, docker]
```

Or say it check by check, `true` to check and `false` to skip; or `recheck: true` to check one learner in full,
alone:

```yaml
    recheck:              # only these: true runs, false is skipped
      aidlc: false
      lint: true
      architecture: true
      test: true
      security: false
      docker: false
      quality: false
      sonar: false

    recheck: true         # this learner only, every check
```

- The next run checks **only** these two learners, Learner One for lint, unit tests and architecture, Learner
  Two for AI-DLC, secrets and Docker. Every other result, theirs and everyone else's, stays as saved.
- Names: `aidlc`, `lint`, `architecture`, `test`, `security`, `docker`, `quality` (complexity, duplication and
  CodeQL), `sonar`. SonarCloud reads the unit tests' coverage, so list `sonar` with `test`.
- It runs once. A later push does not repeat it; change the list (or run the workflow with *force*) to run it
  again. You can leave the line in place or delete it.
- Learners waiting with a new commit are checked in full by the next run that has no pending `recheck:`
  (the daily run, or *Run workflow*). A learner with no saved result yet always gets a full check.
- A recheck that leaves a check without a result is over too; the next run then checks that learner in full.
- *Run workflow* with *force* on, or with *only* set to one learner, ignores `recheck:` and checks in full.

---

## 10. Two modules in one repo (`ref`, `folder`)

The next module's work may stay in the same repo, on a branch of its own, in a folder of its own, or both. Each
module's list then says where its work is:

```yaml
# modules/hr/submissions.yml
  - name: Learner One
    repo: learner-one/work
    project: project-1
    stack: node

# modules/crm/submissions.yml
  - name: Learner One
    repo: learner-one/work
    ref: feature/week-2-crm               # the branch of this module
    folder: week-2-crm                    # only when the work is in a folder of that branch
    project: project-1
    parts:                                # seen from the folder
      - { path: api, stack: node }
      - { path: web, stack: react }
```

- With `folder`, only that folder is checked. What a repo keeps once, at its top, counts for it too: the BMAD install, the
  `.gitignore`, and this project's documents. Gitleaks still reads the whole history of the checked branch.
- A document at the top is this project's when it was written or changed since the folder's first commit. Older ones are
  taken for the other module's, and the report says so. If they are this project's, name them: `docs: aidlc-docs`.
- A folder that is not on the branch stops that learner's check, and the saved result stays.
- When the first module's branch is cleared for the next one, set the first module's `lock:` to the time before it.
