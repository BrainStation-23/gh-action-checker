# Verification

Run on 2026-12-10 on a copy of the repo with 15 invented learners (scratch folder, not committed).

| ID | Check | Result |
|---|---|---|
| CG-5 | Must items pass; Trivy fails, quality missing, Docker (as should) fails, SonarCloud n/a: passed, needs none, should lists Docker, 65/100 | pass |
| CG-5 | Should and good items all n/a: passed, 75/75 (left out of the total) | pass |
| CG-5 | One must item partial: not passed, needs Lint | pass |
| CG-6 | Headless Chrome on `file://`: results (15 learners, 39 glossary marks), how-it-works steps and scoring, guide (3 stories, 9 mark parts, 13 dos, 8 slides) all drawn; icons shown | pass |
| CG-6 | `site.js` byte for byte the same on a second run (quiet run) | pass |
| CG-7 | Line map at 1024: no two labels overlap (measured), rails pass behind the labels; 390: no sideways scroll | pass |
| CG-1, CG-2 | Guide at 1440 light and dark, 390 light: cover, path, story, marks, do and don't, your call; arrow key steps slides; no level word and no named stack | pass |
| CG-4 | `new_module.py` on a throwaway second module (scratch copy only, deleted after) writes `guide.yml`; the guide shows two module chips and switches stories | pass |
| - | `ruff check scripts/`, `node --check` on every script, no console error | pass |
| CG-8 | 28 examples shown under the rules at 1440; no console error | pass |
| CG-9 | Submission format, starter guide, README, ARCHITECTURE, SECURITY and the 3 briefs render at 1440 (light and dark) and 390 with no sideways scroll; 13 ARCHITECTURE diagrams and 6 README diagrams all drawn; four-backtick examples shown as code; brief titles carry no level; from `file://` too (8 sections, 5 tables, the flow) | pass |
| CG-10 | Guide, story brief, reader, Back: lands on the same story slide; links in the guide carry `from=guide`; no `../*.md` link left in docs/ | pass |
| CG-11, CG-12 | 48 examples on the guide at 1440 (story lines included); the five new rules shown under Must, Must not and Should not; no console error | pass |
| CG-13, CG-14 | Guide in dark at 1440: 12 must and 6 should lines on the Do side, the two diagram rules and two testing rules shown with examples; rule text matches `scripts/aidlc_check.py` (folder, Mermaid kinds, image names) | pass |
| CG-15 | A repo with the starter `.gitignore`, a Dockerfile and a `.dockerignore`: pass. A repo with a bare `.gitignore`, a committed `.claude/skills/` and a Dockerfile with no `.dockerignore`: fail, naming all three | pass |
| CG-17 | `site.yml` parses; same pinned checkout and push-with-token pattern as the scoreboard job | pass (not run on GitHub) |
| CG-18 | Results, guide, how it works and reader at 1440 and 390 (no sideways scroll), reader in dark and light (terminal code readable in both), guide path labels no longer overlap; Geist Mono loads from `assets/fonts/` (document.fonts reports it loaded, no outside request) | pass |

Not checked: a run on GitHub (the bot writing `site.js`), Safari, real phones. A module created by the new-module
workflow is pushed with the workflow token, which does not start check-all; its guide appears on the site after the
next run (daily or by hand).
