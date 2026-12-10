# Results site · requirements

A page that shows every learner's result in detail, check by check, with exact marks, updated by itself after each
run, at no cost and with no server.

| ID | Requirement |
|---|---|
| RS-1 | After every run the scoreboard job writes the site's data and commits it with the scoreboards; a run that changes nothing commits nothing. |
| RS-2 | A run of one module never drops another module from the site. |
| RS-3 | GitHub Pages serves `docs/` from `main`; no build step, no outside script, font or service. |
| RS-4 | Per module: how many passed, what holds most learners back, and one square per learner. |
| RS-5 | A table of every learner: result (passed, or the must-pass checks still needed), every check as pass, partial, fail, no result or not counted, with counts or coverage, and the score. Search, show passed or not yet, filter by project, sort. |
| RS-6 | One click opens a learner's full report: verdict, must-pass checks, marks per check (1, ½, 0), unit tests per part, lint per linter, security per tool, every AI-DLC item, code quality, Docker and SonarCloud, links to the repo, commit and report file. |
| RS-7 | Charts of the group: every check across learners, how scores spread, unit tests by stack. A part of a chart filters the table. |
| RS-8 | Light and dark themes: the system's by default, a switch that is remembered, no flash on load. |
| RS-9 | Works from 320 px: the table becomes rows of cards; the report is a sheet that can be dragged away. |
| RS-10 | Motion that serves the reader: one entrance on load, bars that move from where they are, a report that eases in; everything rests under reduced motion. |
| RS-11 | Keyboard and screen reader: every control named, visible focus, arrow keys between learners, Escape closes the sheet and focus goes back. |
| RS-12 | Shared CSS and JS: both pages in `docs/` load the same font, colour tokens, top bar and theme code; page files hold only what one page needs. |
| RS-13 | Every value from the data is written as text, never as HTML; only `https` links from the data are shown. |
