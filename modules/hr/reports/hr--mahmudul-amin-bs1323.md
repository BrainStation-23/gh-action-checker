# Mahmudul Amin (BS1323) · HR module

[Back to the scoreboard](../SCOREBOARD.md) · ✅ pass · 🟡 partial (some parts passed) · ❌ fail · ⚠️ no result · n/a not counted

| Repo | Commit | Project | Level | Track | Stacks | Result | Marks |
|---|---|---|---|---|---|---|---|
| [mahmudul-bs23/RMGHRModule](https://github.com/mahmudul-bs23/RMGHRModule) | `4322a02` | Fleet Management with rule-based HR letters and a mobile API (about 3 hours) | - | code | dotnet (api), angular (web), playwright (e2e) | ❌ not passed | 6.7/95 (7%, Needs work) |

## Marks

Not passed yet: needs AI-DLC and docs, BMAD, Lint, Unit tests, No secrets.

| Item | Category | Result | Earned | Of | Share | Detail |
|---|---|---|---|---|---|---|
| AI-DLC and docs | Must pass | ⚠️ | 0 | 20 | 0% | no result (job failed or cancelled) |
| BMAD | Must pass | ⚠️ | 0 | 5 | 0% | no result (job failed or cancelled) |
| Lint | Must pass | ⚠️ | 0 | 15 | 0% | no result (job failed or cancelled) |
| Unit tests | Must pass | 🟡 | 6.7 | 20 | 33% | 1/3 part(s) passed, 1 passed, 0 failed, 0 skipped, no coverage report |
| No secrets | Must pass | ⚠️ | 0 | 5 | 0% | no result (job failed or cancelled) |
| Dependencies and risky code | Good to have | ⚠️ | 0 | 10 | 0% | no result (job failed or cancelled) |
| Code quality | Good to have | ⚠️ | 0 | 15 | 0% | complexity: no result (job failed or cancelled); duplication: no result (job failed or cancelled); codeql-csharp: 0 error(s), 4 warning(s), 0 note(s); codeql-javascript-typescript: 0 error(s), 0 warning(s), 0 note(s) |
| Docker | Good to have | ⚠️ | 0 | 5 | 0% | no result (job failed or cancelled) |
| SonarCloud | Good to have | n/a | - | - | - | SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false) |
| **Total** | - | - | **6.7** | **95** | **7%** | Needs work |

## All checks

| Check | Result | Detail |
|---|---|---|
| AI-DLC, BMAD and docs | ⚠️ | no result (job failed or cancelled) |
| Lint | ⚠️ | no result (job failed or cancelled) |
| Unit tests | 🟡 | 1/3 part(s) passed, 1 passed, 0 failed, 0 skipped, no coverage report |
| Security | ⚠️ | no result (job failed or cancelled) |
| Docker | ⚠️ | no result (job failed or cancelled) |
| Code quality | ⚠️ | complexity: no result (job failed or cancelled); duplication: no result (job failed or cancelled); codeql-csharp: 0 error(s), 4 warning(s), 0 note(s); codeql-javascript-typescript: 0 error(s), 0 warning(s), 0 note(s) |
| SonarCloud | n/a | SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false) |

## Unit tests by stack

| Part | Stack | Result | Passed | Failed | Skipped | Coverage | Time | Why |
|---|---|---|---|---|---|---|---|---|
| dotnet (api) | dotnet | ❌ | - | - | - | - | 7s | install failed: `dotnet restore` (exit 1) |
| angular (web) | angular | ✅ | 1 | 0 | 0 | - | 36s | - |
| playwright (e2e) | playwright | ❌ | - | - | - | - | 46s | `npx playwright test` exit 1; test count not read, 46s |

Commands run:

- `web`: `npx ng test --watch=false --browsers=ChromeHeadless --code-coverage`
- `e2e`: `npx playwright test`

## Code quality

| Tool | Result | Detail |
|---|---|---|
| codeql-csharp | ✅ | 0 error(s), 4 warning(s), 0 note(s) |
| codeql-javascript-typescript | ✅ | 0 error(s), 0 warning(s), 0 note(s) |
