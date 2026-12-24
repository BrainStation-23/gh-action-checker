# Filters, tables, logos and an easy way in: verification

Checked on 2026-12-24 against the container on port 8770, with the real results.

| What | How | Result |
|---|---|---|
| Backend tests | all, in three parts | 423 pass |
| Types and lint, both sides, unused code, secrets | `make types`, `make lint`, `npm run unused`, `make secrets` | clean |
| Filters | results and reports at 1440 light, 768 light and dark, 375 dark (Bangla): ask for, leave out, turn round, clear | right counts, nothing outside its box |
| Logos | every technology against the files | 416 technologies, no file missing |
| Tables | results and reports at 1440, 768 and 375, light and dark, pointer on a logo | no broken picture, no page wider than its window |
| The six questions | each pressed at 1440 light and 375 dark (Bangla); the search shows them and finds one by its words | each opens its place |
| Errors in the browser | every page above | none |

PageSpeed (Lighthouse, one run a page) is in the table below: performance, accessibility, best practices, SEO.

| Page | Phone | Desktop |
|---|---|---|
| Home | 100 100 100 100 | 100 100 100 100 |
| Results | 100 100 100 100 | 100 100 100 100 |
| Git and AI | 99 100 100 100 | 100 100 100 100 |
| Growth | 100 100 100 100 | 100 100 100 100 |
| Runs, reports, how it works, guide, paper, API | 100 100 100 100 | not run |
| One learner | 100 100 100 66 | not run |

The results page had fallen to 92 on a phone, because it moved while it loaded (0.174). The bar with the choice of a module now
comes in the same step as the page, and headings wait in a fallback face of the right width. The page no longer moves (0).

A learner's page asks search engines to stay away, so its SEO figure is low by intention.

## Not covered

- Nobody who is new to the app has tried it. The way in was judged by its words and by where each link leads.
- Safari and a real phone were not tried.
- Twelve technologies have no free logo and wear a sign of the app's own set.
