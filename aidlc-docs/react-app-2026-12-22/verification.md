# The results app · verification

- RA-70 in a real run: its share was only worked out from the saved findings and the file lists.
State of 23 December 2026, on the code of that day. Projects and branches on every page and the checker's new eye for
documents are not committed yet; the rest is pushed.

## Checks

| Check | How | Result |
|---|---|---|
| Server tests | `make test` | 356 passed |
| Strict types, generated lists | `make types` | clean in 120 Python files and the whole frontend; the lists are up to date |
| Lint, unused code | `make lint` | 0 errors, 20 warnings, nothing unused |
| Secrets, history and files | `make secrets` | 83 commits and every file: no leak |
| Words | a script | 1,828 keys, the same in both languages, with the same gaps to fill in |
| Sync off by default | tests of the rounds; the menu opened and switched at 1440, 375 and 320 px, light and dark, English and Bangla | the server starts without asking GitHub; switched on, it read the repos and the page followed; nothing cut off. A repo that was never read is still fetched once |
| Contrast | every text on 14 pages, measured on what is really behind it; 1440 px English and 390 px Bangla, light and dark | body text 4.5 or more, large text 3 or more. One number on the results page is lower while the floating bar passes beside it |
| Widths | 25 pages and tabs at 320, 375, 768 and 1100 px, light in English and dark in Bangla | 200 views, none wider than the window. Before, two pages stuck out of a phone |
| Projects and branches | pictures of every page that names a piece of work at 1440 px, most also at 375 px; light, dark, English and Bangla in turn, not every mix | each shows its project and its branch with a sign, and a press leads to the others with the same; the filters hold only what the data has |
| Chrome, Firefox 162, Safari's engine (WebKit 27.2) | 14 pages, wide and phone, light and dark | no error |
| Many modules and people | a copy with seven modules of 0 to 45 people | every page opens without an error; a module with nobody says so |
| End of a page | 13 pages at 390, 768, 1024 and 1440 px, light and dark, both languages: turned to the end with a wheel, on against it, and trembling there; also with the bar folded | nothing moves. Before, 55 to 84 changes in a second. The same in Firefox and Safari's engine |
| Open lists | 40 lists and calendars at 390 to 1440 px, at the end of a page, over the footer, the bar and while the page gets shorter | inside the window, on top, 6 px from the button; no page grows. The same in Firefox and Safari's engine |
| Slider | by hand, with the keys, typed, a band, reset, Escape | the address and the table follow; a figure under the other end is held one step above it. The same in Firefox and Safari's engine |
| Averages | a copy with two marked modules of invented people, one module still waiting | the same number on the table, the panel and a person's page; a module not handed in has no number anywhere, also not in the exports |
| CRM and HR in one repo | the same copy with invented runs on two branches | each module shows its own branch |
| Rules of every step | 1440, 1024 and 390 px, light and dark, both languages; a test that every step has its rules in both languages | no sideways scroll, no error |
| Repairs of the second reading | Chrome, invented people, 1440 and 390 px: a typed figure left by a press beside it, a filter nobody has, two modules in one list | as asked |
| Pass number | the saved results read with 50, 60 and 70; the next run planned without starting it; the scoreboards rebuilt in a copy first | who passed follows the number, every mark stays, and nobody is checked again because of it |
| One person's trouble | run 34 on GitHub stopped for all: git was still tidying a folder that was being deleted. The same error forced on the old and the new code; 32 entries typed wrong beside a good one; the plan step on a copy | the old code stops with that error, the new one goes on; the good one is checked beside 31 of them, and only a line that makes the whole file unreadable still stops the run; on the copy only the two people asked for are checked, and no real entry reads differently |
| Container | `docker ps`, `docker stats` | healthy; 84 of its 192 MB in use |

## The run of 23 December

The push of `c80fd78` started it. Read from the saved results and the list of jobs, not from the logs.

| Part | Result |
|---|---|
| CRM | the four who handed in, every check, each on their own branch or folder; no tool without a result except SonarCloud, which is off |
| HR | one waiting recheck of the architecture gave its marks; every other mark is as before, and six people hold their lock |
| Shown as failed on GitHub | on purpose: a job is red when a learner's check fails. The scoreboard job passed |

## What the checker sees in a repo

Three of the four who handed in CRM lost marks for documents that are there, and the fourth for layers its solution has. The
old and the new checker ran side by side over 13 commits of learners' repos, reading files only: nothing that passed before
fails now.

| Repo | Parts of AI-DLC found, before | Now | Why |
|---|---|---|---|
| 1 | 0 of 3 | 3 of 11 | its documents stand at the top of the repo, beside the folder it named; most of the method's files are not there |
| 2 | 5 of 11 | 9 of 11 | other names for the same documents |
| 3 | 7 of 11 | 10 of 11 | other names for the same documents |
| 4 | 9 of 11 | 9 of 11 | nothing was missed |

BMAD of the first repo now counts as installed, and the layers of a .NET solution, the fourth repo's, are found. A
secret scan's four hits in the fourth repo are two keys made up for tests and two ids in a test report; the rule was
left as it is.

Only a run on GitHub can prove the rest: Docker with a filled-in `.env`, and the second try of tests with a database.

## Known faults of the marking scripts

Found by reading, tried together on a copy, not applied: a change there checks everyone without a passed lock again. None of
them took marks in the run above.

| Fault | Where |
|---|---|
| A learner with `folder:` and no lock whose folder is gone at a new commit gets 0 instead of the last result | `scoreboard.py`, `row_of` |
| One tool that did not start costs its share, and the result is saved as final | `scoreboard.py`, `state.save` |
| With `folder:`, files outside the folder still count for one linter | `checks.py` |
| A learner's own tests can write into the folder of the results | `check-all.yml` |

## Google page speed

Lighthouse with its usual settings, on this machine: speed, access, good practice, search engines.

| Page | Phone | Desktop |
|---|---|---|
| Home, results, git and AI, growth | 100, 100, 100, 100 | 100, 100, 100, 100 |
| How it works, runs, reports | 100, 100, 100, 100 | not measured |
| A learner | 100, 100, 100, 66 | 100, 100, 100, 66 |
| Guide, paper, API | 100, 100, 100, 100 | not measured |
| Documents | 99, 100, 100, 100 | not measured |

A learner's page has 66 on purpose: `robots.txt` keeps people out of search engines.

The same phone with its network and processor really slowed down, which is stricter than the usual settings:

| Page | Speed, before | Speed, now | Page does not answer, before | Now |
|---|---|---|---|---|
| Git and AI | 56 | 83 | 1,144 ms | 127 ms |
| Results | 82 | 84 | 179 ms | 135 ms |
| Growth | not measured | 84 | not measured | 54 ms |

What is left there is the network: 1.5 Mbit a second, and more than half a second before each answer starts.

## Processor and memory

Share of one core of an Apple M4, page and graphics, at 1440 px on a sharp screen. "Before" was measured three seconds after
opening only.

| Page | 3 s after opening, before | 3 s, now | 11 s, now | Scrolling, before | Scrolling, now |
|---|---|---|---|---|---|
| Home | 20 / 39 | 1 / 1 | 0 / 1 | 23 / 27 | 18 / 20 |
| Results | 21 / 26 | 22 / 23 | 3 / 2 | 29 / 23 | 29 / 18 |
| Git and AI | 26 / 35 | 16 / 11 | 7 / 2 | 26 / 23 | 26 / 19 |
| A learner | 16 / 27 | 2 / 2 | 1 / 1 | 25 / 27 | 23 / 24 |
| Growth | 21 / 34 | 25 / 35 | 2 / 2 | 24 / 33 | 22 / 33 |
| How it works | 18 / 29 | 1 / 1 | 1 / 1 | 24 / 23 | 22 / 23 |

- A small animation in the head never stopped, so no page came to rest. It now moves once a second.
- Results and Growth play a moving picture when they open. It stops by itself after about ten seconds.
- Scrolling keeps 60 frames a second, on a phone four times slower too; no task is longer than 50 ms.
- Nine pages opened three times: 6.2 MB, then 6.9 MB of memory; nothing is left behind.
- The answers a page keeps are now limited: seven rounds of the pages stay between 15 and 21 MB.
- Six rounds over 24 pages, tabs and filters after the last changes: 10.0 to 11.8 MB, and as many elements and listeners at
  the end as at the start. What grew between the second and the fifth round is the browser's own compiled code.
- Slowest answers to a click on that slow phone: the search 144 ms, the theme 112 ms, the language 216 ms.

## A fair check, checked 2026-12-23

- The reasons, the second try of an install, each part on its own, the counts of several test tools, the filled settings and
  the shell of a Makefile have tests of their own (`test_fair.py`, `test_findings.py`, `test_second_try.py`).
- Gitleaks, Trivy and Semgrep were run on made-up repos in Docker. All three wrote the report that is read here (Semgrep with nothing found); a
  made-up value in a test file and a plain id were left out, and a GitHub token in a test file was still found.
- Not run: a whole check of a real repo with these changes. That happens on GitHub, after a push.

## The report files, checked 2026-12-23

- Every kind of report was saved in every format from a running app and answered 200; the PDFs were looked at page by page,
  Word and Excel in the preview of macOS. The report of all learners went from 7 pages to 3, that of all checks to 9.
- The results page writes its own PDF in the browser; it was saved in English and Bangla through Chrome and looked at.
- The widths of columns and the names of projects have tests (`test_layout.py`).

## The chips, the tables and the orb, checked 2026-12-23

- 100 views, at 375 and 1440 px, in English on light and in Bangla on dark: none wider than its screen, no error. The results board fits 1440 px.
- The results, reports, runs, AI table, learner and first page were looked at in pictures, on a desk and on a phone.
- The orb was seen after a failed run only. A run going on and a passed run were not seen.

## Not checked

- `DEPLOY.md` on a real server, with Caddy or nginx in front.
- A real phone, the real Safari, a screen reader. WebKit without a graphics card draws the glass slowly.
- A real Redis and a real syslog.
- A new commit after a passed lock, in a real run.
- The exports in the real Postman, Insomnia and Bruno; the report files in Microsoft Excel, Word and Acrobat.
- A job's log from GitHub: it needs a token.
- GitLab against a real project.
- A real Sync, by the button or by the clock.
- The Bangla, by a second person.
