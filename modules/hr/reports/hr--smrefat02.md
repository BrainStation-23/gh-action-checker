# smrefat02 · HR module

[Back to the scoreboard](../SCOREBOARD.md) · ✅ pass · 🟡 partial (some parts passed) · ❌ fail · ⚠️ no result · n/a not part of the track

| Repo | Commit | Project | Track | Stacks | Score |
|---|---|---|---|---|---|
| [BrainStation-23/gh-action-checker](https://github.com/BrainStation-23/gh-action-checker) | `7edf02f` | Junior: Leave Management (about 2 hours) | code | node (.) | 4/5 |

## Summary

| Check | Result | Detail |
|---|---|---|
| AI-DLC, BMAD and docs | ✅ | 14 record and doc checks passed |
| Lint | 🟡 | 16/20 linter(s) clean (flavor javascript); errors in EDITORCONFIG_EDITORCONFIG_CHECKER (1), MARKDOWN_MARKDOWN_LINK_CHECK (1), TYPESCRIPT_STANDARD (1), YAML_V8R (1) |
| Unit tests | ✅ | 1/1 part(s) passed, 248 passed, 0 failed, 0 skipped, coverage 92.7% from 1 report(s) |
| Security | 🟡 | found by semgrep; clean: gitleaks, trivy |
| Docker | n/a | not dockerized (runs without Docker) |
| Code quality | ✅ | complexity: 3 function(s) above complexity 15 (allowed 5); worst: entry_of, main, check_test; duplication: 0.5% duplicated lines (allowed 5%); codeql-javascript-typescript: 0 error(s), 0 warning(s), 0 note(s) |
| SonarCloud | n/a | SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false) |

## Unit tests by stack

| Part | Stack | Result | Passed | Failed | Skipped | Coverage | Time | Why |
|---|---|---|---|---|---|---|---|---|
| node (.) | node | ✅ | 248 | 0 | 0 | 92.7% | 37s | - |

Commands run:

- `.`: `npm test -- --coverage`

## Lint by linter

Full MegaLinter output: the `lint-report` artifact of the run.

| Item | Result | Detail |
|---|---|---|
| EDITORCONFIG_EDITORCONFIG_CHECKER | ❌ | 1 error(s) in 177 file(s) |
| MARKDOWN_MARKDOWN_LINK_CHECK | ❌ | 1 error(s) in 19 file(s) |
| TYPESCRIPT_STANDARD | ❌ | 1 error(s) in 100 file(s) |
| YAML_V8R | ❌ | 1 error(s) in 14 file(s) |
| ACTION_ACTIONLINT | ✅ | 0 error(s) in 2 file(s) |
| API_SPECTRAL | ✅ | 0 error(s) in 2 file(s) |
| CSS_STYLELINT | ✅ | 0 error(s) in 1 file(s) |
| HTML_DJLINT | ✅ | 0 error(s) in 1 file(s) |
| HTML_HTMLHINT | ✅ | 0 error(s) in 1 file(s) |
| JAVASCRIPT_PRETTIER | ✅ | 0 error(s) in 3 file(s) |
| JSON_JSONLINT | ✅ | 0 error(s) in 7 file(s) |
| JSON_NPM_PACKAGE_JSON_LINT | ✅ | 0 error(s) in 7 file(s) |
| JSON_PRETTIER | ✅ | 1 error(s) in 7 file(s) |
| JSON_V8R | ✅ | 0 error(s) in 7 file(s) |
| MARKDOWN_MARKDOWNLINT | ✅ | 21 error(s) in 19 file(s) |
| MARKDOWN_MARKDOWN_TABLE_FORMATTER | ✅ | 1 error(s) in 19 file(s) |
| REPOSITORY_GIT_DIFF | ✅ | 0 error(s) |
| TYPESCRIPT_PRETTIER | ✅ | 0 error(s) in 100 file(s) |
| YAML_PRETTIER | ✅ | 1 error(s) in 14 file(s) |
| YAML_YAMLLINT | ✅ | 0 error(s) in 14 file(s) |

## Security by tool

| Item | Result | Detail |
|---|---|---|
| semgrep | ❌ | found risky code patterns |
| gitleaks | ✅ | no secrets in the whole git history |
| trivy | ✅ | no fixable HIGH,CRITICAL dependency and config issues |

## AI-DLC, BMAD and docs, item by item

| Item | Result | Detail |
|---|---|---|
| aidlc-docs folder | ✅ | aidlc-docs/ found |
| AI-DLC files | ✅ | 12 required file(s) present and filled in |
| BMAD | ✅ | installed in _bmad/, agent named in 7 business doc(s) |
| state file | ✅ | aidlc-state.md shows progress |
| requirements | ✅ | aidlc-docs/inception/requirements/requirement-verification-questions.md, aidlc-docs/inception/requirements/requirements.md |
| questions answered | ✅ | 1 question file(s), every answer filled |
| design or plan | ✅ | aidlc-docs/inception/application-design/application-design.md, aidlc-docs/inception/plans/execution-plan.md, aidlc-docs/inception/user-stories/stories.md |
| design sections | ✅ | architecture and data model headings found |
| stories and acceptance criteria | ✅ | 17 stories, 69 Given/When/Then criteria |
| diagrams | ✅ | architecture, data-model drawn |
| construction records | ✅ | aidlc-docs/construction/build-and-test/build-and-test-summary.md, aidlc-docs/construction/web-smoke-checklist.md |
| audit log | ✅ | audit.md found |
| README | ✅ | 1936 words, setup, usage and tests covered |
| API docs | ✅ | docs/api/openapi.yaml |

## Code quality

| Tool | Result | Detail |
|---|---|---|
| codeql-javascript-typescript | ✅ | 0 error(s), 0 warning(s), 0 note(s) |
| complexity | ✅ | 3 function(s) above complexity 15 (allowed 5); worst: entry_of, main, check_test |
| duplication | ✅ | 0.5% duplicated lines (allowed 5%) |

Functions above the complexity limit:

| Where | Measure |
|---|---|
| scripts/submissions.py:128: | entry_of has 35 NLOC, 19 CCN, 380 token, 4 PARAM, 35 length, 0 ND |
| scripts/matrix.py:90: | main has 32 NLOC, 18 CCN, 362 token, 0 PARAM, 32 length, 0 ND |
| scripts/test_check.py:147: | check_test has 15 NLOC, 17 CCN, 237 token, 2 PARAM, 15 length, 0 ND |

## Docker

n/a not dockerized (runs without Docker)
