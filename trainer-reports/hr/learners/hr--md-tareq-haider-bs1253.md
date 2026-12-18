# Md. Tareq Haider (BS1253) · HR module

[Back to the scoreboard](../SCOREBOARD.md) · ✅ pass · 🟡 partial (some parts passed) · ❌ fail · ⚠️ no result · n/a not counted

| Repo | Commit | Project | Level | Track | Stacks | Result | Marks |
|---|---|---|---|---|---|---|---|
| [TareqHaider93/FleetManagement](https://github.com/TareqHaider93/FleetManagement) | `57f7330` | Fleet Management with rule-based HR letters and a mobile API (about 3 hours) | - | code | dotnet (src/api) | ❌ not passed | 50.7/100 (50.7%, Fair) |

## Marks

Not passed yet: needs AI-DLC and docs, Lint, Architecture and implementation, Unit tests.

| Item | Category | Result | Earned | Of | Share | Detail |
|---|---|---|---|---|---|---|
| AI-DLC and docs | Must pass | 🟡 | 6.8 | 15 | 45% | AI-DLC files: missing: inception/requirements/requirements.md, inception/requirements/prd.md, inception/requirements/srs.md, inception/user-stories/personas.md, inception/user-stories/epics.md, inception/user-stories/stories.md, inception/plans/execution-plan.md, inception/application-design/application-design.md, inception/application-design/data-model.md, construction/build-and-test/build-and-test-summary.md; requirements: no inception/**/requirements*.md; questions answered: no question file with [Answer]: tags; design or plan: no design, plan or stories file under inception/; construction records: nothing under construction/ yet; ignore files: .gitignore does not cover: .cursor, .windsurf, .codex, .gemini, .kiro, .continue, .roo, .cline, .clinerules, .augment, .opencode, .qwen, .trae, .junie, .amazonq, .agents, .skills |
| BMAD | Must pass | ✅ | 5 | 5 | 100% | installed in _bmad/, agent named in 7 business doc(s) |
| Lint | Must pass | 🟡 | 8.6 | 10 | 86% | 12/14 linter(s) clean (flavor dotnet); errors in API_SPECTRAL (1), YAML_YAMLLINT (20) |
| Architecture and implementation | Must pass | 🟡 | 12 | 15 | 80% | 4/5 passed; runs: docker-compose.yml: docker compose up (exit 1); not running: api, db, test |
| Unit tests | Must pass | ⚠️ | 0 | 20 | 0% | no result (job failed or cancelled) |
| No secrets | Must pass | ✅ | 5 | 5 | 100% | no secrets in the whole git history |
| Dependencies and risky code | Good to have | 🟡 | 5 | 10 | 50% | semgrep: found risky code patterns |
| Code quality | Good to have | 🟡 | 3.3 | 10 | 33% | complexity: 0 function(s) above complexity 15 (allowed 5); duplication: 5.8% duplicated lines (allowed 5%); codeql-csharp: CodeQL did not finish (no SARIF); re-run it, and open the job log if it repeats |
| Docker | Good to have | ✅ | 5 | 5 | 100% | dockerized: docker-compose.yml is valid and builds |
| SonarCloud | Good to have | n/a | - | - | - | SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false) |
| **Total** | - | - | **50.7** | **100** | **50.7%** | Fair |

## All checks

| Check | Result | Detail |
|---|---|---|
| AI-DLC, BMAD and docs | ❌ | 9/15 passed; AI-DLC files: missing: inception/requirements/requirements.md, inception/requirements/prd.md, inception/requirements/srs.md, inception/user-stories/personas.md, inception/user-stories/epics.md, inception/user-stories/stories.md, inception/plans/execution-plan.md, inception/application-design/application-design.md, inception/application-design/data-model.md, construction/build-and-test/build-and-test-summary.md; requirements: no inception/**/requirements*.md; questions answered: no question file with [Answer]: tags; design or plan: no design, plan or stories file under inception/; construction records: nothing under construction/ yet; ignore files: .gitignore does not cover: .cursor, .windsurf, .codex, .gemini, .kiro, .continue, .roo, .cline, .clinerules, .augment, .opencode, .qwen, .trae, .junie, .amazonq, .agents, .skills |
| Lint | 🟡 | 12/14 linter(s) clean (flavor dotnet); errors in API_SPECTRAL (1), YAML_YAMLLINT (20) |
| Architecture and implementation | 🟡 | 4/5 passed; runs: docker-compose.yml: docker compose up (exit 1); not running: api, db, test |
| Unit tests | ⚠️ | no result (job failed or cancelled) |
| Security | 🟡 | found by semgrep; clean: gitleaks, trivy |
| Docker | ✅ | dockerized: docker-compose.yml is valid and builds |
| Code quality | 🟡 | complexity: 0 function(s) above complexity 15 (allowed 5); duplication: 5.8% duplicated lines (allowed 5%); codeql-csharp: CodeQL did not finish (no SARIF); re-run it, and open the job log if it repeats |
| SonarCloud | n/a | SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false) |

## Lint by linter

Full MegaLinter output: the `lint-report` artifact of the run.

| Item | Result | Detail |
|---|---|---|
| API_SPECTRAL | ❌ | 1 error(s) in 1 file(s) |
| YAML_YAMLLINT | ❌ | 20 error(s) in 3 file(s) |
| CSHARP_CSHARPIER | ✅ | 1 warning(s), not blocking in 145 file(s) |
| CSHARP_DOTNET_FORMAT | ✅ | 1 warning(s), not blocking in 142 file(s) |
| CSHARP_ROSLYNATOR | ✅ | 3 warning(s), not blocking in 3 file(s) |
| DOCKERFILE_HADOLINT | ✅ | 0 error(s) in 1 file(s) |
| JSON_JSONLINT | ✅ | 0 error(s) in 2 file(s) |
| JSON_PRETTIER | ✅ | 0 error(s) in 2 file(s) |
| JSON_V8R | ✅ | 0 error(s) in 2 file(s) |
| MARKDOWN_MARKDOWNLINT | ✅ | 129 warning(s), not blocking in 106 file(s) |
| MARKDOWN_MARKDOWN_TABLE_FORMATTER | ✅ | 1 warning(s), not blocking in 106 file(s) |
| REPOSITORY_GIT_DIFF | ✅ | 0 error(s) |
| YAML_PRETTIER | ✅ | 1 warning(s), not blocking in 3 file(s) |
| YAML_V8R | ✅ | 0 error(s) in 3 file(s) |

## Security by tool

| Item | Result | Detail |
|---|---|---|
| semgrep | ❌ | found risky code patterns |
| gitleaks | ✅ | no secrets in the whole git history |
| trivy | ✅ | no fixable HIGH,CRITICAL dependency and config issues |

## AI-DLC, BMAD and docs, item by item

| Item | Result | Detail |
|---|---|---|
| AI-DLC files | ❌ | missing: inception/requirements/requirements.md, inception/requirements/prd.md, inception/requirements/srs.md, inception/user-stories/personas.md, inception/user-stories/epics.md, inception/user-stories/stories.md, inception/plans/execution-plan.md, inception/application-design/application-design.md, inception/application-design/data-model.md, construction/build-and-test/build-and-test-summary.md |
| requirements | ❌ | no inception/**/requirements*.md |
| questions answered | ❌ | no question file with [Answer]: tags |
| design or plan | ❌ | no design, plan or stories file under inception/ |
| construction records | ❌ | nothing under construction/ yet |
| ignore files | ❌ | .gitignore does not cover: .cursor, .windsurf, .codex, .gemini, .kiro, .continue, .roo, .cline, .clinerules, .augment, .opencode, .qwen, .trae, .junie, .amazonq, .agents, .skills |
| aidlc-docs folder | ✅ | aidlc-docs/ found |
| BMAD | ✅ | installed in _bmad/, agent named in 7 business doc(s) |
| state file | ✅ | aidlc-state.md shows progress |
| design sections | ✅ | architecture and data model headings found |
| stories and acceptance criteria | ✅ | 21 stories, 81 Given/When/Then criteria |
| diagrams | ✅ | architecture, data-model drawn |
| audit log | ✅ | audit.md found |
| README | ✅ | 3504 words, setup, usage and tests covered |
| API docs | ✅ | docs/api/openapi.yaml |

## Architecture and implementation, item by item

| Item | Result | Detail |
|---|---|---|
| runs: docker-compose.yml | ❌ | docker compose up (exit 1); not running: api, db, test |
| architecture document | ✅ | architecture and data model headings found; architecture, data-model drawn |
| parts match the design | ✅ | 1 part(s) present, with code, named in the design |
| layers: dotnet (src/api) | ✅ | found: entry points, logic, data |
| API docs | ✅ | docs/api/openapi.yaml |

## Code quality

| Tool | Result | Detail |
|---|---|---|
| codeql-csharp | ⚠️ | CodeQL did not finish (no SARIF); re-run it, and open the job log if it repeats |
| complexity | ✅ | 0 function(s) above complexity 15 (allowed 5) |
| duplication | ❌ | 5.8% duplicated lines (allowed 5%) |

## Docker

✅ dockerized: docker-compose.yml is valid and builds
