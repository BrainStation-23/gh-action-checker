# React app · verification

Checked on 127.0.0.1 in the built-in browser with the repo's own data, on 2026-12-22.

| Requirement | How it was checked | Result |
|---|---|---|
| RA-1 | Every route answers; unknown names give 404 or 422; paths outside the repo are refused | done |
| RA-2 | Search, sort, picks, compare, report, try it fixed, options, code, commits, branches, pull requests; the controls of both sites listed side by side | done; the old site's pages were not clicked through one by one |
| RA-3 | Files read on each change; no result or guide text in the code | done by reading the code; no file was changed with a page open |
| RA-4 | `en.json` and `bn.json` have the same 417 keys; numbers and file names in 495 translated texts match the English | done; the Bangla is not yet read by a second person |
| RA-5 | Diagram seen in Bangla, light, at 1440 px | done |
| RA-6 | Page width equals the screen at 375 px on all six pages; light and dark screenshots of most pages | done; no screen reader run |
| RA-7 | All four formats made for one report, two reports, the paper and the instructions, in Bangla | files are made; their layout was not looked at |
| RA-8 | `git status`: this change adds `app/`, `CLAUDE.md` and this folder, and edits the two ignore files | done |

Known: picked rows show faint vertical lines in the dark theme.

Not checked: a real Sync, Safari, Firefox, automated tests (none written).
