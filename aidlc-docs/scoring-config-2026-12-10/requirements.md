# Scoring as data, percentage partial marks, levels and the liquid glass site

Asked on 2026-12-10: keep steps and data that may change in their own files; partial results by percentage; total
marks; graphs and grouping and filters by level; must, should and good to have, partial and the rest managed as
data; a liquid glass look; and a report on code-convention tools per stack and the free tier.

| ID | Requirement |
|---|---|
| SC-1 | One file, `config/scoring.yml`, holds the statuses, categories (`must`, `should`, `good`), the partial mode, every scored item (check, parts, category, marks) and the bands. No mark, category or item list stays in code. |
| SC-2 | A module can change any part in a `scoring:` block of its `module.yml`; categories and items merge by key, `drop: true` removes an item. |
| SC-3 | A partial result earns the share of its parts that passed (`ratio`), or 50% (`half`), or nothing (`none`); an item can set its own mode. |
| SC-4 | Total = marks earned ÷ marks of the items that apply, as a percent, with a band. Items whose check does not apply are left out. |
| SC-5 | Passed = every item of a category with `required: true` passed in full. `should` items are listed as next to fix. Replaces `MUST_PASS` and `gates.py`. |
| SC-6 | A project has a level (`{title, level}` in `module.yml`; a title like `Level 1: …` still works). Scoreboard, CSV, reports and site show it. |
| SC-7 | Scoreboard, report and CSV show marks per item, total, percent and band; the overview shows, per item, the category, marks and average earned. |
| SC-8 | The site draws items, categories, statuses and bands from each module's `scoring` in `site.json`: no list in the page code. |
| SC-9 | The site filters by level, groups the table by level, and charts marks per item, the spread of percents, bands and levels. Every chart part filters the table. |
| SC-10 | The how-it-works steps live in `docs/data/how-it-works.json`; its scoring section is drawn from `docs/data/scoring.json`, written from `config/scoring.yml`. |
| SC-11 | Liquid glass: translucent blurred panels over a still colour field, in light and dark; solid panels under reduced transparency or more contrast; motion off under reduced motion. |
| SC-12 | The theme switch works on every page, also opened from disk; opened from disk, the pages say how to serve them. |
| SC-13 | A report on code-convention tools per stack, what the lint job covers, the gaps and the free tier (`conventions-analysis.md`). |
