# Md Sefat Ahmed (BS2234) acme-leave · HR module

[Back to the scoreboard](../SCOREBOARD.md) · ✅ pass · 🟡 partial (some parts passed) · ❌ fail · ⚠️ no result · n/a not counted

| Repo | Commit | Project | Level | Track | Stacks | Result | Marks |
|---|---|---|---|---|---|---|---|
| [SeFatAhMed1848/acme-leave](https://github.com/SeFatAhMed1848/acme-leave) | `496593d` | Leave Management (about 2 hours) | - | code | node (api), react (web), playwright (e2e) | ❌ not passed | 52.7/100 (52.7%, Fair) |

## Marks

Not passed yet: needs AI-DLC and docs, Lint, Architecture and implementation, Unit tests.

| Item | Category | Result | Earned | Of | Share | Detail |
|---|---|---|---|---|---|---|
| AI-DLC and docs | Must pass | 🟡 | 8.2 | 15 | 55% | AI-DLC files: missing: inception/requirements/requirements.md, inception/user-stories/stories.md, inception/plans/execution-plan.md, inception/application-design/application-design.md, inception/application-design/data-model.md, construction/build-and-test/build-and-test-summary.md; requirements: no inception/**/requirements*.md; questions answered: no question file with [Answer]: tags; construction records: nothing under construction/ yet; ignore files: .gitignore does not cover: .windsurf, .codex, .gemini, .kiro, .continue, .roo, .cline, .clinerules, .augment, .opencode, .qwen, .trae, .junie, .amazonq, .skills |
| BMAD | Must pass | ✅ | 5 | 5 | 100% | installed in _bmad/, agent named in 7 business doc(s) |
| Lint | Must pass | 🟡 | 7.9 | 10 | 79% | 11/14 linter(s) clean (flavor javascript); errors in CSS_STYLELINT (74), HTML_DJLINT (2), TYPESCRIPT_STANDARD (1) |
| Architecture and implementation | Must pass | 🟡 | 10 | 15 | 67% | 4/6 passed; runs: node (api): exited before answering (code 1): Error: Cannot find module '/home/runner/work/gh-action-checker/gh-action-checker/work/api/dist/server.js'; runs: react (web): `npm run build` failed: sh: 1: tsc: not found |
| Unit tests | Must pass | ❌ | 0 | 20 | 0% | 0/1 part(s) passed, no coverage report |
| No secrets | Must pass | ✅ | 5 | 5 | 100% | no secrets in the whole git history |
| Dependencies and risky code | Good to have | ✅ | 10 | 10 | 100% | no fixable HIGH,CRITICAL dependency and config issues; no risky code patterns |
| Code quality | Good to have | 🟡 | 6.7 | 10 | 67% | complexity: 2 function(s) above complexity 15 (allowed 5); worst: App, (anonymous); duplication: 1.5% duplicated lines (allowed 5%); codeql-javascript-typescript: CodeQL did not finish (no SARIF); re-run it, and open the job log if it repeats |
| Docker | Good to have | n/a | - | - | - | not dockerized (runs without Docker) |
| SonarCloud | Good to have | n/a | - | - | - | SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false) |
| **Total** | - | - | **52.7** | **100** | **52.7%** | Fair |

## All checks

| Check | Result | Detail |
|---|---|---|
| AI-DLC, BMAD and docs | ❌ | 10/15 passed; AI-DLC files: missing: inception/requirements/requirements.md, inception/user-stories/stories.md, inception/plans/execution-plan.md, inception/application-design/application-design.md, inception/application-design/data-model.md, construction/build-and-test/build-and-test-summary.md; requirements: no inception/**/requirements*.md; questions answered: no question file with [Answer]: tags; construction records: nothing under construction/ yet; ignore files: .gitignore does not cover: .windsurf, .codex, .gemini, .kiro, .continue, .roo, .cline, .clinerules, .augment, .opencode, .qwen, .trae, .junie, .amazonq, .skills |
| Lint | 🟡 | 11/14 linter(s) clean (flavor javascript); errors in CSS_STYLELINT (74), HTML_DJLINT (2), TYPESCRIPT_STANDARD (1) |
| Architecture and implementation | 🟡 | 4/6 passed; runs: node (api): exited before answering (code 1): Error: Cannot find module '/home/runner/work/gh-action-checker/gh-action-checker/work/api/dist/server.js'; runs: react (web): `npm run build` failed: sh: 1: tsc: not found |
| Unit tests | ❌ | 0/1 part(s) passed, no coverage report |
| Security | ✅ | clean: gitleaks, trivy, semgrep |
| Docker | n/a | not dockerized (runs without Docker) |
| Code quality | 🟡 | complexity: 2 function(s) above complexity 15 (allowed 5); worst: App, (anonymous); duplication: 1.5% duplicated lines (allowed 5%); codeql-javascript-typescript: CodeQL did not finish (no SARIF); re-run it, and open the job log if it repeats |
| SonarCloud | n/a | SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false) |

## Unit tests by stack

| Part | Stack | Result | Passed | Failed | Skipped | Coverage | Time | Why |
|---|---|---|---|---|---|---|---|---|
| node, react, playwright (Makefile) | node, react, playwright | ❌ | - | - | - | - | 5s | install failed: `make install` (exit 2) |

## Lint by linter

Full MegaLinter output: the `lint-report` artifact of the run.

| Item | Result | Detail |
|---|---|---|
| CSS_STYLELINT | ❌ | 74 error(s) in 1 file(s) |
| HTML_DJLINT | ❌ | 2 error(s) in 1 file(s) |
| TYPESCRIPT_STANDARD | ❌ | 1 error(s) in 14 file(s) |
| API_SPECTRAL | ✅ | 0 error(s) in 1 file(s) |
| HTML_HTMLHINT | ✅ | 0 error(s) in 1 file(s) |
| JSON_JSONLINT | ✅ | 0 error(s) in 8 file(s) |
| JSON_PRETTIER | ✅ | 0 error(s) in 8 file(s) |
| JSON_V8R | ✅ | 0 error(s) in 8 file(s) |
| MARKDOWN_MARKDOWNLINT | ✅ | 1 warning(s), not blocking in 4 file(s) |
| MARKDOWN_MARKDOWN_TABLE_FORMATTER | ✅ | 1 warning(s), not blocking in 4 file(s) |
| REPOSITORY_GIT_DIFF | ✅ | 0 error(s) |
| YAML_PRETTIER | ✅ | 1 warning(s), not blocking in 1 file(s) |
| YAML_V8R | ✅ | 0 error(s) in 1 file(s) |
| YAML_YAMLLINT | ✅ | 0 error(s) in 1 file(s) |

## Security by tool

| Item | Result | Detail |
|---|---|---|
| gitleaks | ✅ | no secrets in the whole git history |
| trivy | ✅ | no fixable HIGH,CRITICAL dependency and config issues |
| semgrep | ✅ | no risky code patterns |

## AI-DLC, BMAD and docs, item by item

| Item | Result | Detail |
|---|---|---|
| AI-DLC files | ❌ | missing: inception/requirements/requirements.md, inception/user-stories/stories.md, inception/plans/execution-plan.md, inception/application-design/application-design.md, inception/application-design/data-model.md, construction/build-and-test/build-and-test-summary.md |
| requirements | ❌ | no inception/**/requirements*.md |
| questions answered | ❌ | no question file with [Answer]: tags |
| construction records | ❌ | nothing under construction/ yet |
| ignore files | ❌ | .gitignore does not cover: .windsurf, .codex, .gemini, .kiro, .continue, .roo, .cline, .clinerules, .augment, .opencode, .qwen, .trae, .junie, .amazonq, .skills |
| aidlc-docs folder | ✅ | aidlc-docs/ found |
| BMAD | ✅ | installed in _bmad/, agent named in 7 business doc(s) |
| state file | ✅ | aidlc-state.md shows progress |
| design or plan | ✅ | aidlc-docs/inception/user-stories/user-stories.md |
| design sections | ✅ | architecture and data model headings found |
| stories and acceptance criteria | ✅ | 6 stories, 15 Given/When/Then criteria |
| diagrams | ✅ | architecture, data-model drawn |
| audit log | ✅ | audit.md found |
| README | ✅ | 248 words, setup, usage and tests covered |
| API docs | ✅ | docs/api/openapi.yaml |

## Architecture and implementation, item by item

| Item | Result | Detail |
|---|---|---|
| runs: node (api) | ❌ | exited before answering (code 1): Error: Cannot find module '/home/runner/work/gh-action-checker/gh-action-checker/work/api/dist/server.js' |
| runs: react (web) | ❌ | `npm run build` failed: sh: 1: tsc: not found |
| architecture document | ✅ | architecture and data model headings found; architecture, data-model drawn |
| parts match the design | ✅ | 3 part(s) present, with code, named in the design |
| layers: node (api) | ✅ | found: entry points, logic, data |
| API docs | ✅ | docs/api/openapi.yaml |

## Code quality

| Tool | Result | Detail |
|---|---|---|
| codeql-javascript-typescript | ⚠️ | CodeQL did not finish (no SARIF); re-run it, and open the job log if it repeats |
| complexity | ✅ | 2 function(s) above complexity 15 (allowed 5); worst: App, (anonymous) |
| duplication | ✅ | 1.5% duplicated lines (allowed 5%) |

Functions above the complexity limit:

| Where | Measure |
|---|---|
| web/src/App.tsx:103: | App has 440 NLOC, 39 CCN, 1739 token, 0 PARAM, 934 length, 0 ND |
| api/src/app.ts:451: | (anonymous) has 65 NLOC, 16 CCN, 464 token, 2 PARAM, 137 length, 0 ND |

## Docker

n/a not dockerized (runs without Docker)
