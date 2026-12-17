<!-- Written by scripts/summary.py from site.json: run it again, do not edit. -->
# HR module · Week 1 · summary for the trainer

From the check run of 2026-12-17 ([run](https://github.com/BrainStation-23/gh-action-checker/actions/runs/50021910846)). Scores and bands as on the [scoreboard](SCOREBOARD.md).

## At a glance

- Learners checked: **5**
- Passed every must-pass item: **0 of 5**
- Average score: **47.5%**
- Bands: Good 1 · Fair 2 · Needs work 2
- Highest score: Md. Mostafizur Rahman (BS2193), 75.1% (Good)

## Ranking

| # | Learner | Project | Score | Band | Result | Must-pass items missing |
|---|---|---|---|---|---|---|
| 1 | Md. Mostafizur Rahman (BS2193) | Leave Management | 71.3/95 (75.1%) | Good | ❌ not yet | AI-DLC and docs, Lint, No secrets |
| 2 | Md Sefat Ahmed (BS2234) acme-leave | Leave Management | 58.4/90 (64.9%) | Fair | ❌ not yet | AI-DLC and docs, Lint, Unit tests |
| 3 | Md. Tareq Haider (BS1253) | Fleet Management with rule-based HR letters and a mobile API | 48/95 (50.5%) | Fair | ❌ not yet | AI-DLC and docs, Lint, Unit tests, No secrets |
| 4 | Fuad Hasan (BS0848) | Fleet Management with rule-based HR letters and a mobile API | 37.8/95 (39.8%) | Needs work | ❌ not yet | AI-DLC and docs, BMAD, Lint, Unit tests, No secrets |
| 5 | Mahmudul Amin (BS1323) | Fleet Management with rule-based HR letters and a mobile API | 6.7/95 (7.0%) | Needs work | ❌ not yet | AI-DLC and docs, BMAD, Lint, Unit tests, No secrets |

## Where the group is weak

| Item | Category | Group average | ✅ | 🟡 | ❌ | ⚠️ |
|---|---|---|---|---|---|---|
| No secrets | Must pass | 20% | 1 | 0 | 3 | 1 |
| Unit tests | Must pass | 27% | 1 | 1 | 2 | 1 |
| Dependencies and risky code | Good to have | 30% | 1 | 1 | 2 | 1 |
| AI-DLC and docs | Must pass | 53% | 0 | 4 | 0 | 1 |
| BMAD | Must pass | 60% | 3 | 0 | 1 | 1 |
| Lint | Must pass | 60% | 0 | 4 | 0 | 1 |
| Code quality | Good to have | 63% | 2 | 2 | 0 | 1 |
| Docker | Good to have | 75% | 3 | 0 | 0 | 1 |

**Teach next:** No secrets, Unit tests, AI-DLC and docs: the must-pass items the group scored lowest on.

## Each learner

### Md. Mostafizur Rahman (BS2193)

Leave Management · [mostafiz2025/leave-management-system](https://github.com/mostafiz2025/leave-management-system) `6cb6984` · **75.1%**, Good · [full report](reports/hr--md-mostafizur-rahman-bs2193.md)

- Done well: BMAD, Unit tests, Code quality, Docker
- To fix:
  - ❌ Dependencies and risky code (0/10): trivy: found fixable HIGH,CRITICAL dependency and config issues
  - ❌ No secrets (0/5): gitleaks: found secrets in the whole git history
  - 🟡 AI-DLC and docs (15.7/20): AI-DLC files: missing: construction/build-and-test/build-and-test-summary.md
  - 🟡 Lint (10.6/15): 12/17 linter(s) clean (flavor javascript)

### Md Sefat Ahmed (BS2234) acme-leave

Leave Management · [SeFatAhMed1848/acme-leave](https://github.com/SeFatAhMed1848/acme-leave) `496593d` · **64.9%**, Fair · [full report](reports/hr--md-sefat-ahmed-bs2234-acme-leave.md)

- Done well: BMAD, No secrets, Dependencies and risky code, Code quality
- To fix:
  - ❌ Unit tests (0/20): 0/1 part(s) passed, no coverage report
  - 🟡 AI-DLC and docs (11.4/20): AI-DLC files: missing: inception/requirements/requirements.md, inception/user-stories/stories.md, inception/plans/execution-plan.md, incept…
  - 🟡 Lint (12/15): 12/15 linter(s) clean (flavor javascript)

### Md. Tareq Haider (BS1253)

Fleet Management with rule-based HR letters and a mobile API · [TareqHaider93/FleetManagement](https://github.com/TareqHaider93/FleetManagement) `57f7330` · **50.5%**, Fair · [full report](reports/hr--md-tareq-haider-bs1253.md)

- Done well: BMAD, Docker
- To fix:
  - ❌ No secrets (0/5): gitleaks: found secrets in the whole git history
  - ⚠️ Unit tests (0/20): no result (job failed or cancelled)
  - 🟡 AI-DLC and docs (10/20): AI-DLC files: missing: inception/requirements/requirements.md, inception/requirements/prd.md, inception/requirements/srs.md, inception/user…
  - 🟡 Lint (13/15): 13/15 linter(s) clean (flavor dotnet)
  - 🟡 Code quality (10/15): complexity: 0 function(s) above complexity 15 (allowed 5)
  - 🟡 Dependencies and risky code (5/10): semgrep: found risky code patterns

### Fuad Hasan (BS0848)

Fleet Management with rule-based HR letters and a mobile API · [fuadwasi/AcmeLogistics_FleetnHR](https://github.com/fuadwasi/AcmeLogistics_FleetnHR) `980076b` · **39.8%**, Needs work · [full report](reports/hr--fuad-hasan-bs0848.md)

- Done well: Docker
- To fix:
  - ❌ Unit tests (0/20): 0/1 part(s) passed, no coverage report
  - ❌ Dependencies and risky code (0/10): trivy: found fixable HIGH,CRITICAL dependency and config issues
  - ❌ BMAD (0/5): BMAD: BMAD not installed (no _bmad or .bmad-core or bmad folder)
  - ❌ No secrets (0/5): gitleaks: found secrets in the whole git history
  - 🟡 AI-DLC and docs (15.7/20): AI-DLC files: missing: inception/user-stories/personas.md, inception/user-stories/epics.md, inception/user-stories/stories.md, inception/ap…
  - 🟡 Lint (9.6/15): 16/25 linter(s) clean (flavor dotnetweb)
  - 🟡 Code quality (7.5/15): complexity: 7 function(s) above complexity 15 (allowed 5)

### Mahmudul Amin (BS1323)

Fleet Management with rule-based HR letters and a mobile API · [mahmudul-bs23/RMGHRModule](https://github.com/mahmudul-bs23/RMGHRModule) `4322a02` · **7.0%**, Needs work · [full report](reports/hr--mahmudul-amin-bs1323.md)

- Done well: nothing passed in full yet
- To fix:
  - ⚠️ AI-DLC and docs (0/20): no result (job failed or cancelled)
  - ⚠️ Lint (0/15): no result (job failed or cancelled)
  - ⚠️ Code quality (0/15): complexity: no result (job failed or cancelled)
  - ⚠️ Dependencies and risky code (0/10): no result (job failed or cancelled)
  - ⚠️ BMAD (0/5): no result (job failed or cancelled)
  - ⚠️ No secrets (0/5): no result (job failed or cancelled)
  - ⚠️ Docker (0/5): no result (job failed or cancelled)
  - 🟡 Unit tests (6.7/20): 1/3 part(s) passed, 1 passed, 0 failed, 0 skipped, no coverage report
