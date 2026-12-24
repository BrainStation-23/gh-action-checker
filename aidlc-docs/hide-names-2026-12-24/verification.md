# People can be hidden: verification

Checked on 2026-12-24 against the container on port 8770, with the real results.

| What | How | Result |
|---|---|---|
| Backend tests | all, in three parts | 423 pass |
| Types and lint, both sides, unused code | `make types`, `make lint` | clean |
| Secrets | `make secrets` | none found |
| Every page | 23 pages at 1440 light and 375 dark (Bangla) and 768 dark; each text, link, picture, title and address is compared with the names, accounts, repos, branches, commit numbers and titles | nothing readable |
| Callouts, search, the menu of learners | eight callouts on each of four pages, one search, one menu | nothing readable |
| Links to the code host | results, commits, a learner's commits | none has an address; a press says why |
| Addresses | 14 with invented names, there and back | all come back |
| Kinds | each switched off and on, all off, all on; `HIDDEN` empty, `off`, some, and written wrong | only the chosen kinds are blurred |
| Settings | 1440 light, 375 light and dark (Bangla): people, colours, language | each works and nothing is cut |
| Searching for a hidden person | a name, an account and the start of a name, in the search window, the results and a report, hidden and shown | nobody while hidden, found once shown |
| The action in the search | hide and show | works |
| The student report on a phone | width | 375 of 375 |

## Not covered

- Report downloads and `/api/...` answers hold the real names.
- A name that is on no list stays readable: a person who is only mentioned in a file or in the text of a pull request.
- Marks stay in view, and dates when that kind is switched off. Someone who knows them can tell who it is.
- The covered address is a code that can be read back, not encryption.
- Safari was not tried. There the text inside a graph goes away in place of the blur.
