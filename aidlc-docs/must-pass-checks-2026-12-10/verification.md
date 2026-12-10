# Must-pass checks · verification

| Requirement | How it was checked | Result |
|---|---|---|
| MP-1 | `MUST_PASS` read through `settings.items_of`; order on the scoreboard follows the setting | done |
| MP-2 | Sample learner with lint 🟡: "needs BMAD, Lint" | done |
| MP-3 | Design-track learner passed with no unit test gate | done |
| MP-4 | Sample learner with no test result: "needs Unit tests, No secrets" | done |
| MP-5 | Scoreboard from 5 invented learners: 2 of 5 passed, reasons shown | done |
| MP-6 | Report of the design-track learner: must-pass table, Kind column, "-" for checks not counted | done |
| MP-7 | `scoreboard.csv` `result`/`needs`; root index "Passed (must-pass checks)" | done |

Run on a copy of the repo with invented results (`learner-1` style names), not on GitHub. ruff and Gitleaks clean.

Not checked: a real check-all run on GitHub.

Superseded on 2026-12-10 by `aidlc-docs/scoring-config-2026-12-10/`: the must-pass list moved from `MUST_PASS` and `gates.py` to the `must` category of `config/scoring.yml`.
