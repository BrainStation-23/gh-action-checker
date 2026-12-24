# Which commit was checked last, and with which AI: verification

## Checked

- All 528 backend tests, the types, the lint and the search for secrets pass.
- New tests: the date of the checked commit, the date of a result no run checked again, one name for each model however it
  is written, the line of `.gitignore` in the commit that is read, who makes a model and its best proof.
- A script that knows nothing of the app's rules looked for the names of models and tools in every commit message and file
  of every branch. All 13 results agree with it. In one log it finds one more line with a model than the app counts: the
  total of the whole work, which the app leaves out on purpose.
- The results table at 1920 and 1440 px fits without scrolling sideways, but for 5 px in Bangla at 1440. Narrower than
  that it scrolls in its own box, never the page. On a phone every result is a card.
- With people hidden, 23 pages at 1440 px (light, English) and 390 px (dark, Bangla) show no name, commit or branch.

## Not checked

- Safari and Firefox.
- A repo that names a model of one of the eight new makers: none does yet, so only tests cover them.

## Limits

- Only what git keeps can be read. Where a signature was removed or never written, no tool or model is named.
- The date of the marks is the time of the result file or of the last count, whichever is earlier. In a fresh copy it is
  the time of the last count for everyone.
