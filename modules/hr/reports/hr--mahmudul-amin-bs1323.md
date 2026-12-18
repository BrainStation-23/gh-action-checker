# Mahmudul Amin (BS1323) · HR module

[Back to the scoreboard](../SCOREBOARD.md) · ✅ pass · 🟡 partial (some parts passed) · ❌ fail · ⚠️ no result · n/a not counted

| Repo | Commit | Project | Level | Track | Stacks | Result | Marks |
|---|---|---|---|---|---|---|---|
| [mahmudul-bs23/RMGHRModule](https://github.com/mahmudul-bs23/RMGHRModule) | `4322a02` | Fleet Management with rule-based HR letters and a mobile API (about 3 hours) | - | code | dotnet (api), angular (web), playwright (e2e) | ❌ not passed | 29.6/100 (29.6%, Needs work) |

## Marks

Not passed yet: needs AI-DLC and docs, BMAD, Lint, Architecture and implementation, Unit tests.

| Item | Category | Result | Earned | Of | Share | Detail |
|---|---|---|---|---|---|---|
| AI-DLC and docs | Must pass | 🟡 | 5.5 | 15 | 36% | AI-DLC files: missing: inception/requirements/requirements.md, inception/requirements/srs.md, inception/user-stories/personas.md, inception/user-stories/epics.md, inception/user-stories/stories.md, inception/plans/execution-plan.md, inception/application-design/application-design.md, inception/application-design/data-model.md, construction/build-and-test/build-and-test-summary.md; requirements: no inception/**/requirements*.md; questions answered: no question file with [Answer]: tags; stories and acceptance criteria: 0 stories, 0 Given/When/Then criteria (needs 3+ stories, each with a criterion); construction records: nothing under construction/ yet; README: starter template lines (<...>) left; ignore files: .gitignore does not cover: .kiro, .continue, .roo, .cline, .clinerules, .augment, .opencode, .qwen, .trae, .junie, .amazonq, .skills |
| BMAD | Must pass | ❌ | 0 | 5 | 0% | BMAD: BMAD not installed (no _bmad or .bmad-core or bmad folder) |
| Lint | Must pass | ❌ | 0 | 10 | 0% | MegaLinter timed out after 25 minutes |
| Architecture and implementation | Must pass | ⚠️ | 0 | 15 | 0% | 4/5 passed; runs: not started yet; the next check run starts the project |
| Unit tests | Must pass | 🟡 | 6.7 | 20 | 33% | 1/3 part(s) passed, 1 passed, 0 failed, 0 skipped, no coverage report |
| No secrets | Must pass | ✅ | 5 | 5 | 100% | no secrets in the whole git history |
| Dependencies and risky code | Good to have | 🟡 | 5 | 10 | 50% | trivy: found fixable HIGH,CRITICAL dependency and config issues |
| Code quality | Good to have | 🟡 | 7.5 | 10 | 75% | complexity: 1 function(s) above complexity 15 (allowed 5); worst: DbSeeder::SeedFleetAsync; duplication: 16.4% duplicated lines (allowed 5%); codeql-csharp: 0 error(s), 4 warning(s), 0 note(s); codeql-javascript-typescript: 0 error(s), 0 warning(s), 0 note(s) |
| Docker | Good to have | n/a | - | - | - | not dockerized (runs without Docker) |
| SonarCloud | Good to have | n/a | - | - | - | SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false) |
| **Total** | - | - | **29.6** | **100** | **29.6%** | Needs work |

## All checks

| Check | Result | Detail |
|---|---|---|
| AI-DLC, BMAD and docs | ❌ | 7/15 passed; AI-DLC files: missing: inception/requirements/requirements.md, inception/requirements/srs.md, inception/user-stories/personas.md, inception/user-stories/epics.md, inception/user-stories/stories.md, inception/plans/execution-plan.md, inception/application-design/application-design.md, inception/application-design/data-model.md, construction/build-and-test/build-and-test-summary.md; BMAD: BMAD not installed (no _bmad or .bmad-core or bmad folder); requirements: no inception/**/requirements*.md; questions answered: no question file with [Answer]: tags; stories and acceptance criteria: 0 stories, 0 Given/When/Then criteria (needs 3+ stories, each with a criterion); construction records: nothing under construction/ yet; README: starter template lines (<...>) left; ignore files: .gitignore does not cover: .kiro, .continue, .roo, .cline, .clinerules, .augment, .opencode, .qwen, .trae, .junie, .amazonq, .skills |
| Lint | ❌ | MegaLinter timed out after 25 minutes |
| Architecture and implementation | ⚠️ | 4/5 passed; runs: not started yet; the next check run starts the project |
| Unit tests | 🟡 | 1/3 part(s) passed, 1 passed, 0 failed, 0 skipped, no coverage report |
| Security | 🟡 | found by trivy; clean: gitleaks, semgrep |
| Docker | n/a | not dockerized (runs without Docker) |
| Code quality | 🟡 | complexity: 1 function(s) above complexity 15 (allowed 5); worst: DbSeeder::SeedFleetAsync; duplication: 16.4% duplicated lines (allowed 5%); codeql-csharp: 0 error(s), 4 warning(s), 0 note(s); codeql-javascript-typescript: 0 error(s), 0 warning(s), 0 note(s) |
| SonarCloud | n/a | SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false) |

## Unit tests by stack

| Part | Stack | Result | Passed | Failed | Skipped | Coverage | Time | Why |
|---|---|---|---|---|---|---|---|---|
| dotnet (api) | dotnet | ❌ | - | - | - | - | 8s | install failed: `dotnet restore` (exit 1) |
| angular (web) | angular | ✅ | 1 | 0 | 0 | - | 33s | - |
| playwright (e2e) | playwright | ❌ | - | - | - | - | 51s | `npx playwright test` exit 1; test count not read, 51s |

Commands run:

- `web`: `npx ng test --watch=false --browsers=ChromeHeadless --code-coverage`
- `e2e`: `npx playwright test`

## Security by tool

| Item | Result | Detail |
|---|---|---|
| trivy | ❌ | found fixable HIGH,CRITICAL dependency and config issues |
| gitleaks | ✅ | no secrets in the whole git history |
| semgrep | ✅ | no risky code patterns |

## AI-DLC, BMAD and docs, item by item

| Item | Result | Detail |
|---|---|---|
| AI-DLC files | ❌ | missing: inception/requirements/requirements.md, inception/requirements/srs.md, inception/user-stories/personas.md, inception/user-stories/epics.md, inception/user-stories/stories.md, inception/plans/execution-plan.md, inception/application-design/application-design.md, inception/application-design/data-model.md, construction/build-and-test/build-and-test-summary.md |
| BMAD | ❌ | BMAD not installed (no _bmad or .bmad-core or bmad folder) |
| requirements | ❌ | no inception/**/requirements*.md |
| questions answered | ❌ | no question file with [Answer]: tags |
| stories and acceptance criteria | ❌ | 0 stories, 0 Given/When/Then criteria (needs 3+ stories, each with a criterion) |
| construction records | ❌ | nothing under construction/ yet |
| README | ❌ | starter template lines (<...>) left |
| ignore files | ❌ | .gitignore does not cover: .kiro, .continue, .roo, .cline, .clinerules, .augment, .opencode, .qwen, .trae, .junie, .amazonq, .skills |
| aidlc-docs folder | ✅ | aidlc-docs/ found |
| state file | ✅ | aidlc-state.md shows progress |
| design or plan | ✅ | aidlc-docs/inception/user-stories.md |
| design sections | ✅ | architecture and data model headings found |
| diagrams | ✅ | architecture, data-model drawn |
| audit log | ✅ | audit.md found |
| API docs | ✅ | docs/api/openapi.json |

## Architecture and implementation, item by item

| Item | Result | Detail |
|---|---|---|
| runs | ⚠️ | not started yet; the next check run starts the project |
| architecture document | ✅ | architecture and data model headings found; architecture, data-model drawn |
| parts match the design | ✅ | 3 part(s) present, with code, named in the design |
| layers: dotnet (api) | ✅ | found: entry points, logic, data |
| API docs | ✅ | docs/api/openapi.json |

## Code quality

| Tool | Result | Detail |
|---|---|---|
| codeql-csharp | ✅ | 0 error(s), 4 warning(s), 0 note(s) |
| codeql-javascript-typescript | ✅ | 0 error(s), 0 warning(s), 0 note(s) |
| complexity | ✅ | 1 function(s) above complexity 15 (allowed 5); worst: DbSeeder::SeedFleetAsync |
| duplication | ❌ | 16.4% duplicated lines (allowed 5%) |

Functions above the complexity limit:

| Where | Measure |
|---|---|
| api/src/FleetHr.Api/Infrastructure/DbSeeder.cs:76: | DbSeeder::SeedFleetAsync has 152 NLOC, 24 CCN, 1205 token, 3 PARAM, 164 length, 0 ND |

## Docker

n/a not dockerized (runs without Docker)
