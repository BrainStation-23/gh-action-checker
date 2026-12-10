# Plan

1. `config/scoring.yml` with the default rules; `scripts/scoring.py` reads it, merges a module's `scoring:`,
   works out marks per item and the summary (SC-1 to SC-5).
2. `scripts/submissions.py`: project levels and the module's `scoring:` block; `new_module.py` and the template
   write levels (SC-2, SC-6).
3. `scripts/scoreboard.py`, `report.py`, `site_data.py` use the marks and summary; `gates.py` and `MUST_PASS` go
   (SC-5, SC-7). `site_data.py` also writes `docs/data/scoring.json` (SC-10).
4. Site JS reads everything from the data; new level filter, group toggle, band, level and marks charts (SC-8, SC-9).
5. `how-it-works.js` loads its steps and the scoring rules from `docs/data/` (SC-10).
6. Glass tokens in `base.css`, shared by both pages; `results.css` and `how-it-works.css` use them (SC-11).
7. `theme.js` as a classic script so it runs from disk; a hint when a page is opened from disk (SC-12).
8. Conventions analysis from the MegaLinter v8.8.0 flavour lists and descriptors (SC-13).
9. README, ARCHITECTURE, starter guide; verification below.
