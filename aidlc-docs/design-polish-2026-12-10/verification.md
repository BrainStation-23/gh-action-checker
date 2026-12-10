# Verification

Run on 2026-12-10 on a copy of the repo with 15 invented learners (scratch folder, not committed), served on 127.0.0.1.

| ID | Check | Result |
|---|---|---|
| DP-1, DP-2 | Results and how-it-works at 1440, light and dark: one token set; `backdrop-filter` only on bar, sheet and cards | pass |
| DP-3 | Every icon on both pages comes from `icons.svg` | pass |
| DP-4 | Show, level, project and sort are chip rows; thumb lines up with the chosen chip (offset 0 on all six rows); at 390 the rows scroll and no label is cut | pass |
| DP-5 | 37 marks on the results page (AI-DLC, BMAD, Lint, Secrets, Vulns, Docker, Sonar, SonarCloud, coverage...); focus on "Vulns" opens its card; no mark inside the learner table | pass |
| DP-5 | Bug found and fixed: the regex `test()` left `lastIndex` set, so `matchAll` skipped the first term of each text | pass after fix |
| DP-6 | Bones show before data and are hidden once `ready` is set | pass |
| DP-7, DP-8 | Same bar and footer on both pages; no underline on any link | pass |
| DP-9 | How-it-works: dark stage in both themes, step list, scoring example with chips | pass |
| DP-11 | unslop scanners: no hard hit; two vague headings rewritten ("Waiting is used", "The right linter set") | pass |
| - | `node --check` on every script, every data file parses as JSON | pass |
| - | impeccable detector: left are the load shimmer (placeholder only) and the spring curve name (no overshoot) | reviewed |

Not checked: real phones and Safari; a run of the workflow on GitHub (no script changed in this pass).
