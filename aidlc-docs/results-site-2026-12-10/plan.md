# Results site · plan

## Data

1. `scripts/site_data.py`: `write_module()` writes `modules/<key>/site.json` from the scoreboard rows, keeping the old
   time stamp and run link when the rows did not change (RS-1); `write_site()` joins every module's file into
   `docs/data/results.json`, active modules first (RS-2).
2. `scripts/scoreboard.py` calls both; `check-all.yml` adds `docs/data` to the saved paths.

## Page

```
docs/
  index.html, how-it-works.html
  data/results.json
  assets/
    fonts/                  Schibsted Grotesk
    css/base.css            tokens (light and dark), browser surfaces, top bar, theme switch, plate, chips, footer
    css/results.css         results page only
    css/how-it-works.css    how-it-works page only
    js/theme-boot.js        theme before first paint
    js/theme.js             switch, saved choice, top bar edge
    js/how-it-works.js      map page
    js/results/
      main.js               load, state, wiring
      data.js               state, filters, sorting, per-learner questions
      dom.js                element and icon helpers, words, checks
      plate.js              lead sentence, learner squares
      board.js              filters, table, active filter chip, keyboard
      report.js             one learner's report
      charts.js             three charts, tooltips, chart filters
      sheet.js              the report as a draggable sheet on narrow screens
      spring.js             spring, momentum projection, rubber band
```

## Interaction

- Squares, rows and names open the report; on narrow screens it opens as a sheet (RS-9).
- Chart parts are buttons; pressing one filters the table and shows a chip to clear it (RS-7).
- The sheet follows the finger 1:1, carries the release speed into a spring and settles open or closed by where the
  flick would land (RS-9, RS-10).

## Docs

README (results site row, setup step 5 for Pages, layout, Bangla summary), ARCHITECTURE (structure, components, data
flow, file formats), SECURITY (what the site shows), `starter/GUIDE.md`.
