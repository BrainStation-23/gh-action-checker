# Which commit brought it: verification

## Verified

- All 592 backend tests, 18 frontend tests, types and lint pass. After the full run the invented finding in the test site
  got its missing `status`; the types and the tests of the API were run again.
- On the saved results of every learner each named place led to a commit: none was lost. The largest has 85 places in
  21 commits.
- The panel at 1440, 834 and 390 px, light and dark, Bangla and English: nothing cut, no sideways scroll, no overlaps, no
  errors in the console.
- With people hidden, the title, the person and the date of each commit are blurred.
- A press on a place opens its file at its line, also in an older commit; the button opens the commit.
- The page still scrolls without long tasks. The panel appears 0.5 to 0.8 seconds after the page.
- No file the checker's hash covers was changed: no mark moves and nobody is checked again.

## Not verified

- Two repos have no copy on this machine; their pages show no panel.
- A tool names a few lines for each rule, so other lines with the same finding are not listed.
