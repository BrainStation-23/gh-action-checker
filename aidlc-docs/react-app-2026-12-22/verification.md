# The results app · verification

State of 23 December 2026, on the code of that day. All of it is pushed.

## Checks

| Check | How | Result |
|---|---|---|
| Server tests | `make test` | 316 passed |
| Strict types, generated lists | `make types` | clean in 120 Python files and the whole frontend; the lists are up to date |
| Lint, unused code | `make lint` | 0 errors, 20 warnings, nothing unused |
| Secrets, history and files | `make secrets` | 67 commits and every file: no leak |
| Words | a script | 1,791 keys, the same in both languages, with the same gaps to fill in |
| Sync off by default | tests of the rounds; the menu opened and switched at 1440, 375 and 320 px, light and dark, English and Bangla | the server starts without asking GitHub; switched on, it read the repos and the page followed; nothing cut off. A repo that was never read is still fetched once |
| Contrast | every text on 14 pages, measured on what is really behind it; 1440 px English and 390 px Bangla, light and dark | body text 4.5 or more, large text 3 or more. One number on the results page is lower while the floating bar passes beside it |
| Widths | 14 pages at 320, 390 and 1280 px | no sideways scroll |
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
| Container | `docker ps`, `docker stats` | healthy; 60 of its 192 MB in use |

## The run of 23 December

The push of `c80fd78` started it. Read from the saved results and the list of jobs, not from the logs.

| Part | Result |
|---|---|
| CRM | the four who handed in, every check, each on their own branch or folder; no tool without a result except SonarCloud, which is off |
| HR | one waiting recheck of the architecture gave its marks; every other mark is as before, and six people hold their lock |
| Shown as failed on GitHub | on purpose: a job is red when a learner's check fails. The scoreboard job passed |

## Known faults of the marking scripts

Found by reading, tried together on a copy, not applied: a change there checks everyone without a passed lock again. None of
them took marks in the run above.

| Fault | Where |
|---|---|
| A learner with `folder:` and no lock whose folder is gone at a new commit gets 0 instead of the last result | `scoreboard.py`, `row_of` |
| One tool that did not start costs its share, and the result is saved as final | `scoreboard.py`, `state.save` |
| With `folder:`, files outside the folder still count for one linter | `checks.py` |
| A learner's own tests can write into the folder of the results | `check-all.yml` |
| A list entry of the wrong shape under `parts`, `sources` or `env` stops the run for everyone | `submissions.py` |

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
- Slowest answers to a click on that slow phone: the search 144 ms, the theme 112 ms, the language 216 ms.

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
