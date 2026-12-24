# A check that never ends: requirements

One HR mark fell from 52.4 to 44.6 on the same commit. Lint had run out of time, so the run saved none of its results.
The next run checked lint only and took the rest from an older save, made by older rules.

- What a run found is saved even when one of its checks has no result.
- A check without a result keeps what it found earlier, if that was on the same commit with the same settings. The page,
  the scoreboard and the saved file show the same.
- A part without a result (one scanner, one CodeQL language, one test part) is no final result either.
- A learner with anything missing gets a full check in the next run.
- When MegaLinter is stopped, the linters that were done count until then. It is never full marks.
- With fewer than five linters done, lint has no result, as before.
- Commits, lock dates and the marks of each item stay as they are.
