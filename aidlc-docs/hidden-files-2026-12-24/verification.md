# Files, counts and a sign while people are hidden: verification

Checked on 2026-12-24 with invented projects in the tests and the running site at 127.0.0.1:8770.

| What | How | Result |
|---|---|---|
| The server refuses files | Every kind in `unseen` alone, `off`, and no word at all, on tables, drawn reports and the bundle | 403 for each kind; 200 with `off` |
| Closed buttons and the message | A real browser: phone, tablet and desk, light and dark, English and Bangla | The message names what is hidden and follows the settings; its button opens them |
| Search | A name and a repo typed with people shown, then hidden | Found, then nothing; the learner opened before is not listed while hidden |
| Counts of commits | Every readable number on the pages with everything hidden | None counts commits; lines, files, runs and messages stay |
| Movement | 55 frames of the message, two pixels to one | Longest frame 17 ms, none over 20; the springs are fetched after the page is loaded, and not at all with reduced motion |
| Tests | All 518 of the backend | Pass |
| Hidden names | 23 pages at 1440 px in light and at 375 px in dark, Bangla | None can be read |
| Logos and the key of a chart | Pictures at 1440 and 375 px, light and dark; the logo of Docker compared with docker.com | The new logo in both places, no boxes, 20 px and a line above the key |

## Not verified

- The checker's workflow on GitHub: nothing is pushed.
- Firefox and Safari.
