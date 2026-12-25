# Why the marks changed: verification

Checked on 2026-12-25, on this machine, with Chrome, on the site at port 8770.

| What | Result |
|---|---|
| Backend tests | 581 pass, 16 of them new: each cause, several at once, a change met one check later, a broken version, no answer from the host |
| Tests of the pages | 18 pass |
| Types on both sides, lint, unused code | no findings |
| The real history | 12 checks of HR and 7 of CRM that moved marks, read in 0.4 to 1.4 s; the first copy took about 12 s |
| Panels | Results, a learner's page and My page at 1440 light Bangla, 834 dark English and 390 dark Bangla: no page error, nothing cut, none wider than the screen |
| Names shown | no text on top of another at 1440, 834 and 390 |
| People hidden | the new panels tell no name; dates and commits on a learner's page are blurred |
| Scrolling a learner's page | the same with the panel and without it |
| Memory of the container | 71 MB of 192 right after the start |

Mended on the way: "5 marks" was blurred as a day in March, and two old sentences of the checker had no Bangla.

## Not verified

- Safari, Firefox and a real phone.
- A new check that arrives while the site runs: by tests only.
- Why a check that was run again ended differently. The page says that it did, not why.
