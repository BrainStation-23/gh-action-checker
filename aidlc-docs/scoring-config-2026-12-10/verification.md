# Verification

Run on 2026-12-10 on a copy of the repo with 15 invented learners (scratch folder, not committed).

| ID | Check | Result |
|---|---|---|
| SC-1, SC-4 | Scoreboard on the sample: marks per item, `77.9/95 (82%, Good)` style totals, n/a items left out of the total | pass |
| SC-2, SC-3 | Module override `partial: half` and `docker: {category: should, marks: 10}`: Docker listed as Should pass worth 10; partial Lint earned 7.5 of 15 | pass |
| SC-3 | Default ratio: 3 of 4 linters clean earned 11.25 of 15; 5 of 6 AI-DLC items earned 16.7 of 20 | pass |
| SC-5 | Passed / needs match the old must-pass result on the sample (5 of 15 passed) | pass |
| SC-6 | Levels read from `{title, level}` and from `Level 1: …` titles; `new_module.py` writes levels | pass |
| SC-8, SC-9 | Browser: no console error; level filter (5 of 15), group by level (3 groups with averages), band filter (10 of 15), level row filter; every item bar fills 100% after the entrance | pass |
| SC-10 | how-it-works: steps load from JSON, scoring section lists the three categories and a worked example (90 of 95 = 94.7%) | pass |
| SC-11 | Screens at 1440 light and dark and 375 phone; no sideways scroll at 375; design detector finds nothing | pass |
| SC-12 | Theme switch flips both ways on both pages; the classic script no longer clashes with the page's own names | pass |
| quiet run | Two runs with different run links give identical `site.json`, `results.json`, `scoring.json` | pass |
| code | ruff: all checks passed; `node --check` on every script; JSON files parse | pass |

Not verified: a real workflow run on GitHub, GitHub Pages live, Safari and Firefox, a real touch drag, a screen
reader, the conventions findings G2 and G3 on a real learner repo.
