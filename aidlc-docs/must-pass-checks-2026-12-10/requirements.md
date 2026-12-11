# Must-pass checks · requirements

## Decision

A learner passes only when every must-pass check that applies to the track passed in full. The rest are good to
have: they add to the score and never stop anyone passing.

| Must pass | Good to have |
|---|---|
| AI-DLC documents and repo docs (the AI-DLC check without its BMAD item) | Security: Trivy and Semgrep |
| BMAD: installed, and each business document names its agent | Docker (`DOCKER_REQUIRED` stays `false`) |
| Lint: every linter clean | Code quality: CodeQL, complexity, duplication |
| Unit tests: every part passes | Coverage (`MIN_COVERAGE` stays `0`) |
| No secrets: Gitleaks finds none in the history | SonarCloud |

Scoring does not change: ✅ counts 1, 🟡 counts ½, every check that applies counts.

## Requirements

| ID | Requirement |
|---|---|
| MP-1 | One setting lists the must-pass checks: `MUST_PASS=aidlc,bmad,lint,test,secrets`, changeable per module and per learner like any other rule. |
| MP-2 | A partial result never passes a must-pass check. |
| MP-3 | A check that does not apply to the track (unit tests on design and service desk) is left out of the decision. |
| MP-4 | A check with no result (the job did not finish) fails its gate. |
| MP-5 | The scoreboard shows a Result column: passed, or the must-pass checks still needed. |
| MP-6 | Each report starts with the must-pass checks and their reasons, and marks every check as must pass or good to have. |
| MP-7 | The CSV has `result` and `needs`; the module index counts who passed the must-pass checks. |
