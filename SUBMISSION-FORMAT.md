# Submission format

How to hand in a project: fill in `SUBMISSION.md` in your own repo (it comes with `starter/`) and send the repo link to the
trainer. Sections 1 to 7 are for everyone, 8 and 10 for work in more than one repo, branch or module, and 9 for the trainer.

```mermaid
flowchart LR
  A["Learner fills SUBMISSION.md<br/>in their repo"] --> B["Sends the repo link<br/>to the trainer"]
  B --> C["Trainer copies the YAML block<br/>into submissions.yml"]
  C --> D["Saving starts a check;<br/>mistakes show on the scoreboard"]
```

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
| `name` | yes | any text, Bangla allowed | Shown on the scoreboard; unique within the module. In a team module, the name of the team |
| `repo` | yes | `owner/name` or `https://github.com/owner/name` | Must be **public** |
| `project` | yes | a key from the module's `module.yml` | `project-1`, `project-2` or `project-3` in the modules here |
| `track` | no | `code`, `design`, `service-desk` | Default `code` ([other tracks](#5-tracks-other-than-code)) |
| `stack` | code track, one app | one name from [the list](#2-permitted-stack-names), or a list `[node, react]` | The app is at the repo root |
| `parts` | code track, several apps | list of `{ path, stack }` | `path` is the folder from the repo root, or from `folder` |
| `ref` | no | branch or tag | Default: the repo's default branch |
| `folder` | no | a folder of the repo | Only this folder is checked, for a repo that holds two modules ([section 10](#10-two-modules-in-one-repo-ref-folder)) |
| `sources` | no | list of `{ folder, repo, ref }` | Other repos or branches of the same project ([section 8](#8-several-repos-or-branches-one-project)) |
| `install`, `test` | no | shell commands | Replace the automatic commands ([own commands](#6-own-commands)) |

Rules:
- Use **two spaces** for indentation, never tabs. Each entry starts with `  - name:`.
- Use `stack` **or** `parts`, not both. With `parts`, each folder must exist in the repo.
- Capitals in a stack name make no difference, and a space counts as a dash (`React Native` = `react-native`).

Only the trainer sets these:

| Field | Allowed values | Notes |
|---|---|---|
| `lock` | a day or a time, e.g. `2026-12-20` | Later commits never count. Wins over the module's own `lock` |
| `env` | settings from `config/settings.conf` | An exception for one learner |
| `docs` | `aidlc-docs`, `aidlc`, `docs`, `_bmad-output`, or a folder in one | With `folder`: the documents at the top of the repo that are this project's, whatever their age |
| `recheck` | `true`, a list `[lint, test]`, or `{ lint: true, test: false }` | The next run checks just these ([section 9](#9-check-only-some-sections-again-recheck)) |
| `skip` | `true` | Leaves the entry out |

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

What runs for each stack is in `config/stacks.yml`. The trainer can add a stack there.

## 3. Which projects need what

| Module | Project | Must include | Typical shape |
|---|---|---|---|
| HR | `project-1` Leave Management | Back end with REST API and database; a simple web page is optional | `stack: node` or `parts: api + web` |
| HR | `project-2` Recruitment | Back end with REST API and database; public job pages and an HR screen | `parts: api + web` |
| HR | `project-3` Fleet Management | Back end with REST API, versioned mobile API, rules and letters; **no app** | `stack: go` (or any back end) |
| CRM | `project-1` Leads and Pipeline, `project-2` Sales Follow-ups, `project-3` Quotations | Back end with REST API and database, with simple pages | `parts: api + web` |
| HR and CRM teams | all three | Back end with API and database, screens for each role, and a start with `docker compose up` | `parts: api + web` |

Every code project also needs (checked automatically): BMAD installed, the documents filled in, `README.md`, tests, and
an OpenAPI document for the back end. A document counts in `aidlc-docs/`, `aidlc/`, `docs/` or `_bmad-output/`, at the
starter's path or under a usual name such as `docs/02-prd.md` (`aidlc.other_names` in `config/rules.yml`).

## 4. Examples by project and stack

**One app at the root**
```yaml
  - name: Learner One
    repo: learner-one/hr-leave
    project: project-1
    stack: node
```

**An API and a web app in folders**
```yaml
  - name: Learner Two
    repo: learner-two/hr-leave
    project: project-1
    parts:
      - { path: api, stack: laravel }
      - { path: web, stack: vue }
```

**The same, on a branch, with the repo as a link**
```yaml
  - name: Learner Four
    repo: https://github.com/learner-four/recruitment
    project: project-2
    ref: submission
    parts:
      - { path: server, stack: django }
      - { path: client, stack: nextjs }
```

**An API at the root with Playwright tests in a folder**
```yaml
  - name: Learner Six
    repo: learner-six/fleet-platform
    project: project-3
    parts:
      - { path: ., stack: spring-boot }
      - { path: e2e, stack: playwright }
```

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

## 7. Mistakes the checker reports

Shown in the *Entries with mistakes* section of the module scoreboard. The other learners still run.

| Message | Do |
|---|---|
| `name is missing` | Add `name:` |
| `repo must be owner/name or a github.com link` | Use `owner/name`; other sites are not read |
| `project 'x' is not one of project-1, project-2, project-3` | Use a key from the module's `module.yml` |
| `track 'x' is unknown` | `code`, `design` or `service-desk` |
| `unknown stack 'x'` | Use a name from [the list](#2-permitted-stack-names), or ask the trainer to add it |
| `a code track needs stack:, parts: or test:` | Add `stack:` or `parts:` |
| `env X is not a setting` | Use a name from `config/settings.conf` |
| `lock 'x' is not a day like ...` | Write `2026-12-22`, or a time with its zone: `2026-12-22T17:00:00+06:00` |
| `folder 'x' must be a folder inside the repo`, also for `sources:` | Use a plain folder name such as `web`: not empty, no `.`, no leading `/`, no `..` |
| `sources: folder 'x' is used twice` | Give each source its own folder |
| `docs 'x' must be aidlc-docs or ...` | Use a folder from the message, or one inside it |
| `docs: only goes with folder:` | Take `docs:` out; without `folder:` the whole repo is read |
| `recheck: 'x' is not one of ...` | Use a name from the message |
| All jobs red at checkout | The repo is private, renamed or deleted: make it public, or fix `repo:` |
| Step *Other repos and branches* red | A `sources:` repo is private or the branch does not exist: make it public, or fix `repo:`/`ref:` |

## 8. Several repos or branches, one project

When a project lives in more than one repo, or in more than one branch of one repo, list the others under `sources:`. Each is
cloned into its own folder, at its latest commit (or the last one before the lock date), and every check reads the whole tree
as one project. `repo:` stays the main repo: its root holds the AI-DLC docs and the architecture document.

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
- `repo` (default: the main repo, and public like it) and `ref` (default: that repo's default branch).
- A new commit in any of them makes the next run check the learner again.
- Secrets are looked for in each source's own history too, shown as `gitleaks (web)`.

## 9. Check only some sections again (recheck)

For the trainer. To check only some learners, and only some sections of each, add `recheck:` to those entries and push:

```yaml
  - name: Learner One
    repo: learner-one/hr-leave
    project: project-1
    stack: node
    recheck: [lint, test, architecture]
```

Two other ways to write it:

```yaml
    recheck: { lint: true, test: true, docker: false }   # true runs; false, or left out, is skipped
    recheck: true                                        # every check of this learner
```

- The next run checks **only** the learners with a new `recheck:`, and only what it names. Every other result stays as saved.
- Names: `aidlc`, `lint`, `architecture`, `test`, `security`, `docker`, `quality` (complexity, duplication and
  CodeQL), `sonar`. SonarCloud reads the unit tests' coverage, so list `sonar` with `test`.
- It runs once. A later push does not repeat it; change the list to run it again. The line may stay or go.
- Learners with a new commit wait for the next run that has no pending `recheck:` (after a change in `modules/` or `config/`, or *Run workflow*). A
  learner with no saved result yet always gets a full check.
- A recheck that leaves a check without a result is over too; the next run then checks that learner in full.
- *Run workflow* with *force* on, or with *only* set to one learner, ignores `recheck:` and checks in full.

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
