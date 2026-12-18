# Md. Mostafizur Rahman (BS2193) · HR module

[Back to the scoreboard](../SCOREBOARD.md) · ✅ pass · 🟡 partial (some parts passed) · ❌ fail · ⚠️ no result · n/a not counted

| Repo | Commit | Project | Level | Track | Stacks | Result | Marks |
|---|---|---|---|---|---|---|---|
| [mostafiz2025/leave-management-system](https://github.com/mostafiz2025/leave-management-system) | `6cb6984` | Leave Management (about 2 hours) | - | code | node (api), react (web), playwright (e2e) | ❌ not passed | 58/100 (58%, Fair) |

## Marks

Not passed yet: needs AI-DLC and docs, Lint, Architecture and implementation, No secrets.

| Item | Category | Result | Earned | Of | Share | Detail |
|---|---|---|---|---|---|---|
| AI-DLC and docs | Must pass | 🟡 | 10.9 | 15 | 73% | AI-DLC files: missing: construction/build-and-test/build-and-test-summary.md; stories and acceptance criteria: 17 stories, 0 Given/When/Then criteria (needs 3+ stories, each with a criterion); ignore files: .gitignore does not cover: .continue, .roo, .cline, .clinerules, .augment, .qwen, .trae, .junie, .amazonq, .skills |
| BMAD | Must pass | ✅ | 5 | 5 | 100% | installed in _bmad/, agent named in 7 business doc(s) |
| Lint | Must pass | 🟡 | 7.1 | 10 | 71% | 12/17 linter(s) clean (flavor javascript); errors in API_SPECTRAL (1), CSS_STYLELINT (96), DOCKERFILE_HADOLINT (1), MARKDOWN_MARKDOWN_LINK_CHECK (2), TYPESCRIPT_STANDARD (1) |
| Architecture and implementation | Must pass | ⚠️ | 0 | 15 | 0% | 4/5 passed; runs: not started yet; the next check run starts the project |
| Unit tests | Must pass | ✅ | 20 | 20 | 100% | 1/1 part(s) passed, 25 passed, 0 failed, 0 skipped, coverage 91.1% from 4 report(s) |
| No secrets | Must pass | ❌ | 0 | 5 | 0% | gitleaks: found secrets in the whole git history |
| Dependencies and risky code | Good to have | ❌ | 0 | 10 | 0% | trivy: found fixable HIGH,CRITICAL dependency and config issues; semgrep: found risky code patterns |
| Code quality | Good to have | ✅ | 10 | 10 | 100% | complexity: 0 function(s) above complexity 15 (allowed 5); duplication: 1.6% duplicated lines (allowed 5%); codeql-javascript-typescript: 0 error(s), 0 warning(s), 0 note(s) |
| Docker | Good to have | ✅ | 5 | 5 | 100% | dockerized: docker-compose.yml is valid and builds |
| SonarCloud | Good to have | n/a | - | - | - | SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false) |
| **Total** | - | - | **58** | **100** | **58%** | Fair |

## All checks

| Check | Result | Detail |
|---|---|---|
| AI-DLC, BMAD and docs | ❌ | 12/15 passed; AI-DLC files: missing: construction/build-and-test/build-and-test-summary.md; stories and acceptance criteria: 17 stories, 0 Given/When/Then criteria (needs 3+ stories, each with a criterion); ignore files: .gitignore does not cover: .continue, .roo, .cline, .clinerules, .augment, .qwen, .trae, .junie, .amazonq, .skills |
| Lint | 🟡 | 12/17 linter(s) clean (flavor javascript); errors in API_SPECTRAL (1), CSS_STYLELINT (96), DOCKERFILE_HADOLINT (1), MARKDOWN_MARKDOWN_LINK_CHECK (2), TYPESCRIPT_STANDARD (1) |
| Architecture and implementation | ⚠️ | 4/5 passed; runs: not started yet; the next check run starts the project |
| Unit tests | ✅ | 1/1 part(s) passed, 25 passed, 0 failed, 0 skipped, coverage 91.1% from 4 report(s) |
| Security | ❌ | found by gitleaks, trivy, semgrep; clean: none |
| Docker | ✅ | dockerized: docker-compose.yml is valid and builds |
| Code quality | ✅ | complexity: 0 function(s) above complexity 15 (allowed 5); duplication: 1.6% duplicated lines (allowed 5%); codeql-javascript-typescript: 0 error(s), 0 warning(s), 0 note(s) |
| SonarCloud | n/a | SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false) |

## Unit tests by stack

| Part | Stack | Result | Passed | Failed | Skipped | Coverage | Time | Why |
|---|---|---|---|---|---|---|---|---|
| node, react, playwright (Makefile) | node, react, playwright | ✅ | 25 | 0 | 0 | 91.1% | 194s | - |

Commands run:

- `.`: `make test`

## Lint by linter

Full MegaLinter output: the `lint-report` artifact of the run.

| Item | Result | Detail |
|---|---|---|
| API_SPECTRAL | ❌ | 1 error(s) in 2 file(s) |
| CSS_STYLELINT | ❌ | 96 error(s) in 1 file(s) |
| DOCKERFILE_HADOLINT | ❌ | 1 error(s) in 3 file(s) |
| MARKDOWN_MARKDOWN_LINK_CHECK | ❌ | 2 error(s) in 1 file(s) |
| TYPESCRIPT_STANDARD | ❌ | 1 error(s) in 84 file(s) |
| BASH_EXEC | ✅ | 2 error(s) in 2 file(s) |
| BASH_SHELLCHECK | ✅ | 0 error(s) in 2 file(s) |
| BASH_SHFMT | ✅ | 0 error(s) in 2 file(s) |
| JSON_JSONLINT | ✅ | 0 error(s) in 12 file(s) |
| JSON_PRETTIER | ✅ | 1 error(s) in 12 file(s) |
| JSON_V8R | ✅ | 0 error(s) in 12 file(s) |
| MARKDOWN_MARKDOWNLINT | ✅ | 1 error(s) in 1 file(s) |
| MARKDOWN_MARKDOWN_TABLE_FORMATTER | ✅ | 1 error(s) in 1 file(s) |
| REPOSITORY_GIT_DIFF | ✅ | 0 error(s) |
| YAML_PRETTIER | ✅ | 1 error(s) in 3 file(s) |
| YAML_V8R | ✅ | 0 error(s) in 3 file(s) |
| YAML_YAMLLINT | ✅ | 0 error(s) in 3 file(s) |

## Security by tool

| Item | Result | Detail |
|---|---|---|
| gitleaks | ❌ | found secrets in the whole git history |
| trivy | ❌ | found fixable HIGH,CRITICAL dependency and config issues |
| semgrep | ❌ | found risky code patterns |

## AI-DLC, BMAD and docs, item by item

| Item | Result | Detail |
|---|---|---|
| AI-DLC files | ❌ | missing: construction/build-and-test/build-and-test-summary.md |
| stories and acceptance criteria | ❌ | 17 stories, 0 Given/When/Then criteria (needs 3+ stories, each with a criterion) |
| ignore files | ❌ | .gitignore does not cover: .continue, .roo, .cline, .clinerules, .augment, .qwen, .trae, .junie, .amazonq, .skills |
| aidlc-docs folder | ✅ | aidlc-docs/ found |
| BMAD | ✅ | installed in _bmad/, agent named in 7 business doc(s) |
| state file | ✅ | aidlc-state.md shows progress |
| requirements | ✅ | aidlc-docs/inception/requirements/requirement-clarification-questions.md, aidlc-docs/inception/requirements/requirement-verification-questions.md, aidlc-docs/inception/requirements/requirements.md |
| questions answered | ✅ | 4 question file(s), every answer filled |
| design or plan | ✅ | aidlc-docs/inception/application-design/application-design.md, aidlc-docs/inception/plans/application-design-plan.md, aidlc-docs/inception/plans/execution-plan.md |
| design sections | ✅ | architecture and data model headings found |
| diagrams | ✅ | architecture, data-model drawn |
| construction records | ✅ | aidlc-docs/construction/plans/leave-management-code-generation-plan.md |
| audit log | ✅ | audit.md found |
| README | ✅ | 750 words, setup, usage and tests covered |
| API docs | ✅ | docs/api/openapi.yaml |

## Architecture and implementation, item by item

| Item | Result | Detail |
|---|---|---|
| runs | ⚠️ | not started yet; the next check run starts the project |
| architecture document | ✅ | architecture and data model headings found; architecture, data-model drawn |
| parts match the design | ✅ | 3 part(s) present, with code, named in the design |
| layers: node (api) | ✅ | found: entry points, logic, data |
| API docs | ✅ | docs/api/openapi.yaml |

## Code quality

| Tool | Result | Detail |
|---|---|---|
| codeql-javascript-typescript | ✅ | 0 error(s), 0 warning(s), 0 note(s) |
| complexity | ✅ | 0 function(s) above complexity 15 (allowed 5) |
| duplication | ✅ | 1.6% duplicated lines (allowed 5%) |

## Docker

✅ dockerized: docker-compose.yml is valid and builds
