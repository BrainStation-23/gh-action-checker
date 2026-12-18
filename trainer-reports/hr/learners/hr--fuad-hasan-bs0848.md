# Fuad Hasan (BS0848) · HR module

[Back to the scoreboard](../SCOREBOARD.md) · ✅ pass · 🟡 partial (some parts passed) · ❌ fail · ⚠️ no result · n/a not counted

| Repo | Commit | Project | Level | Track | Stacks | Result | Marks |
|---|---|---|---|---|---|---|---|
| [fuadwasi/AcmeLogistics_FleetnHR](https://github.com/fuadwasi/AcmeLogistics_FleetnHR) | `980076b` | Fleet Management with rule-based HR letters and a mobile API (about 3 hours) | - | code | dotnet (api), angular (web), playwright (e2e) | ❌ not passed | 27.3/100 (27.3%, Needs work) |

## Marks

Not passed yet: needs AI-DLC and docs, BMAD, Lint, Architecture and implementation, Unit tests, No secrets.

| Item | Category | Result | Earned | Of | Share | Detail |
|---|---|---|---|---|---|---|
| AI-DLC and docs | Must pass | 🟡 | 10.9 | 15 | 73% | AI-DLC files: missing: inception/user-stories/personas.md, inception/user-stories/epics.md, inception/user-stories/stories.md, inception/application-design/data-model.md; stories and acceptance criteria: 0 stories, 0 Given/When/Then criteria (needs 3+ stories, each with a criterion); ignore files: .gitignore does not cover: .claude, .cursor, .windsurf, .codex, .gemini, .kiro, .continue, .roo, .cline, .clinerules, .augment, .qwen, .trae, .junie, .amazonq, .skills |
| BMAD | Must pass | ❌ | 0 | 5 | 0% | BMAD: BMAD not installed (no _bmad or .bmad-core or bmad folder) |
| Lint | Must pass | 🟡 | 6.4 | 10 | 64% | 16/25 linter(s) clean (flavor dotnetweb); errors in CSS_STYLELINT (12), DOCKERFILE_HADOLINT (1), HTML_DJLINT (4), HTML_HTMLHINT (4), JAVASCRIPT_STANDARD (1), JSON_JSONLINT (1) |
| Architecture and implementation | Must pass | ⚠️ | 0 | 15 | 0% | 4/5 passed; runs: not started yet; the next check run starts the project |
| Unit tests | Must pass | ❌ | 0 | 20 | 0% | 0/1 part(s) passed, no coverage report |
| No secrets | Must pass | ❌ | 0 | 5 | 0% | gitleaks: found secrets in the whole git history |
| Dependencies and risky code | Good to have | ❌ | 0 | 10 | 0% | trivy: found fixable HIGH,CRITICAL dependency and config issues; semgrep: found risky code patterns |
| Code quality | Good to have | 🟡 | 5 | 10 | 50% | complexity: 7 function(s) above complexity 15 (allowed 5); worst: bodyFor, WarningCandidate::ExpiryAsync, Seed::RunAsync; duplication: 23.2% duplicated lines (allowed 5%); codeql-csharp: 0 error(s), 8 warning(s), 0 note(s); codeql-javascript-typescript: 0 error(s), 0 warning(s), 0 note(s) |
| Docker | Good to have | ✅ | 5 | 5 | 100% | dockerized: docker-compose.yml is valid and builds |
| SonarCloud | Good to have | n/a | - | - | - | SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false) |
| **Total** | - | - | **27.3** | **100** | **27.3%** | Needs work |

## All checks

| Check | Result | Detail |
|---|---|---|
| AI-DLC, BMAD and docs | ❌ | 11/15 passed; AI-DLC files: missing: inception/user-stories/personas.md, inception/user-stories/epics.md, inception/user-stories/stories.md, inception/application-design/data-model.md; BMAD: BMAD not installed (no _bmad or .bmad-core or bmad folder); stories and acceptance criteria: 0 stories, 0 Given/When/Then criteria (needs 3+ stories, each with a criterion); ignore files: .gitignore does not cover: .claude, .cursor, .windsurf, .codex, .gemini, .kiro, .continue, .roo, .cline, .clinerules, .augment, .qwen, .trae, .junie, .amazonq, .skills |
| Lint | 🟡 | 16/25 linter(s) clean (flavor dotnetweb); errors in CSS_STYLELINT (12), DOCKERFILE_HADOLINT (1), HTML_DJLINT (4), HTML_HTMLHINT (4), JAVASCRIPT_STANDARD (1), JSON_JSONLINT (1) |
| Architecture and implementation | ⚠️ | 4/5 passed; runs: not started yet; the next check run starts the project |
| Unit tests | ❌ | 0/1 part(s) passed, no coverage report |
| Security | ❌ | found by gitleaks, trivy, semgrep; clean: none |
| Docker | ✅ | dockerized: docker-compose.yml is valid and builds |
| Code quality | 🟡 | complexity: 7 function(s) above complexity 15 (allowed 5); worst: bodyFor, WarningCandidate::ExpiryAsync, Seed::RunAsync; duplication: 23.2% duplicated lines (allowed 5%); codeql-csharp: 0 error(s), 8 warning(s), 0 note(s); codeql-javascript-typescript: 0 error(s), 0 warning(s), 0 note(s) |
| SonarCloud | n/a | SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false) |

## Unit tests by stack

| Part | Stack | Result | Passed | Failed | Skipped | Coverage | Time | Why |
|---|---|---|---|---|---|---|---|---|
| dotnet, angular, playwright (Makefile) | dotnet, angular, playwright | ❌ | - | - | - | - | 0s | install failed: `make install` (exit 2) |

## Lint by linter

Full MegaLinter output: the `lint-report` artifact of the run.

| Item | Result | Detail |
|---|---|---|
| CSS_STYLELINT | ❌ | 12 error(s) in 2 file(s) |
| DOCKERFILE_HADOLINT | ❌ | 1 error(s) in 2 file(s) |
| HTML_DJLINT | ❌ | 4 error(s) in 2 file(s) |
| HTML_HTMLHINT | ❌ | 4 error(s) in 2 file(s) |
| JAVASCRIPT_STANDARD | ❌ | 1 error(s) in 1 file(s) |
| JSON_JSONLINT | ❌ | 1 error(s) in 14 file(s) |
| POWERSHELL_POWERSHELL | ❌ | 36 error(s) in 1 file(s) |
| TYPESCRIPT_STANDARD | ❌ | 1 error(s) in 34 file(s) |
| YAML_YAMLLINT | ❌ | 167 error(s) in 3 file(s) |
| API_SPECTRAL | ✅ | 0 error(s) in 1 file(s) |
| BASH_EXEC | ✅ | 1 error(s) in 1 file(s) |
| BASH_SHELLCHECK | ✅ | 0 error(s) in 1 file(s) |
| BASH_SHFMT | ✅ | 1 error(s) in 1 file(s) |
| CSHARP_CSHARPIER | ✅ | 1 error(s) in 44 file(s) |
| CSHARP_DOTNET_FORMAT | ✅ | 1 error(s) in 41 file(s) |
| CSHARP_ROSLYNATOR | ✅ | 3 error(s) in 3 file(s) |
| JSON_PRETTIER | ✅ | 1 error(s) in 14 file(s) |
| JSON_V8R | ✅ | 0 error(s) in 14 file(s) |
| MARKDOWN_MARKDOWNLINT | ✅ | 2 error(s) in 1 file(s) |
| MARKDOWN_MARKDOWN_LINK_CHECK | ✅ | 0 error(s) in 1 file(s) |
| MARKDOWN_MARKDOWN_TABLE_FORMATTER | ✅ | 1 error(s) in 1 file(s) |
| POWERSHELL_POWERSHELL_FORMATTER | ✅ | 0 error(s) in 1 file(s) |
| REPOSITORY_GIT_DIFF | ✅ | 0 error(s) |
| YAML_PRETTIER | ✅ | 1 error(s) in 3 file(s) |
| YAML_V8R | ✅ | 0 error(s) in 3 file(s) |

## Security by tool

| Item | Result | Detail |
|---|---|---|
| gitleaks | ❌ | found secrets in the whole git history |
| trivy | ❌ | found fixable HIGH,CRITICAL dependency and config issues |
| semgrep | ❌ | found risky code patterns |

## AI-DLC, BMAD and docs, item by item

| Item | Result | Detail |
|---|---|---|
| AI-DLC files | ❌ | missing: inception/user-stories/personas.md, inception/user-stories/epics.md, inception/user-stories/stories.md, inception/application-design/data-model.md |
| BMAD | ❌ | BMAD not installed (no _bmad or .bmad-core or bmad folder) |
| stories and acceptance criteria | ❌ | 0 stories, 0 Given/When/Then criteria (needs 3+ stories, each with a criterion) |
| ignore files | ❌ | .gitignore does not cover: .claude, .cursor, .windsurf, .codex, .gemini, .kiro, .continue, .roo, .cline, .clinerules, .augment, .qwen, .trae, .junie, .amazonq, .skills |
| aidlc-docs folder | ✅ | aidlc-docs/ found |
| state file | ✅ | aidlc-state.md shows progress |
| requirements | ✅ | aidlc-docs/inception/plans/requirements-traceability.md, aidlc-docs/inception/requirements/requirement-verification-questions.md, aidlc-docs/inception/requirements/requirements.md |
| questions answered | ✅ | 4 question file(s), every answer filled |
| design or plan | ✅ | aidlc-docs/inception/application-design/application-design.md, aidlc-docs/inception/application-design/unit-of-work-story-map.md, aidlc-docs/inception/plans/application-design-plan.md |
| design sections | ✅ | architecture and data model headings found |
| diagrams | ✅ | architecture, data-model drawn |
| construction records | ✅ | aidlc-docs/construction/access-control/access-control-audit.md, aidlc-docs/construction/build-and-test/build-and-test-summary.md, aidlc-docs/construction/build-and-test/build-instructions.md |
| audit log | ✅ | audit.md found |
| README | ✅ | 953 words, setup, usage and tests covered |
| API docs | ✅ | docs/api/openapi.yaml |

## Architecture and implementation, item by item

| Item | Result | Detail |
|---|---|---|
| runs | ⚠️ | not started yet; the next check run starts the project |
| architecture document | ✅ | architecture and data model headings found; architecture, data-model drawn |
| parts match the design | ✅ | 3 part(s) present, with code, named in the design |
| layers: dotnet (api) | ✅ | found: entry points, logic, data |
| API docs | ✅ | docs/api/openapi.yaml |

## Code quality

| Tool | Result | Detail |
|---|---|---|
| codeql-csharp | ✅ | 0 error(s), 8 warning(s), 0 note(s) |
| codeql-javascript-typescript | ✅ | 0 error(s), 0 warning(s), 0 note(s) |
| complexity | ❌ | 7 function(s) above complexity 15 (allowed 5); worst: bodyFor, WarningCandidate::ExpiryAsync, Seed::RunAsync |
| duplication | ❌ | 23.2% duplicated lines (allowed 5%) |

Functions above the complexity limit:

| Where | Measure |
|---|---|
| web/src/app/pages/pages.spec.ts:167: | bodyFor has 297 NLOC, 18 CCN, 1157 token, 1 PARAM, 313 length, 0 ND |
| api/Application/LetterPipeline.cs:18: | WarningCandidate::ExpiryAsync has 61 NLOC, 19 CCN, 496 token, 8 PARAM, 65 length, 0 ND |
| api/Infrastructure/Seed.cs:59: | Seed::RunAsync has 153 NLOC, 18 CCN, 1081 token, 2 PARAM, 168 length, 0 ND |
| api/Api/RuleEndpoints.cs:198: | RuleEndpoints::PublishRule has 68 NLOC, 17 CCN, 574 token, 4 PARAM, 75 length, 0 ND |
| api/Api/IdentityEndpoints.cs:286: | IdentityEndpoints::UpdateUser has 51 NLOC, 28 CCN, 498 token, 5 PARAM, 57 length, 0 ND |
| api/Api/MobileEndpoints.cs:124: | MobileEndpoints::ActOnTrip has 88 NLOC, 23 CCN, 660 token, 8 PARAM, 98 length, 0 ND |
| e2e/tests/access-control.spec.ts:16: | (anonymous) has 544 NLOC, 47 CCN, 2481 token, 1 PARAM, 572 length, 0 ND |

## Docker

✅ dockerized: docker-compose.yml is valid and builds
