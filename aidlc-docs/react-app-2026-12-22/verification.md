# The results app · verification

State of 23 December 2026, on the code of that day. Nothing is committed.

## Checks

| Check | How | Result |
|---|---|---|
| Server tests | `make test` | 256 passed |
| Strict types, generated lists | `make types` | clean in 118 Python files and the whole frontend; the lists are up to date |
| Lint, unused code | `make lint` | 0 errors, 20 warnings, nothing unused |
| Secrets, history and files | `make secrets` | 67 commits and every file: no leak |
| Words | a script | 1,749 keys, the same in both languages, none unused |
| Contrast | every text on 14 pages, measured on what is really behind it; 1440 px English and 390 px Bangla, light and dark | body text 4.5 or more, large text 3 or more. One number on the results page is lower while the floating bar passes beside it |
| Widths | 14 pages at 320, 390 and 1280 px | no sideways scroll |
| Chrome, Firefox 162, Safari's engine (WebKit 27.2) | 14 pages, wide and phone, light and dark | no error |
| Many modules and people | a copy with seven modules of 0 to 45 people | every page opens without an error; a module with nobody says so |
| Container | `docker ps`, `docker stats` | healthy; 60 of its 192 MB in use |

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
- A real run on GitHub Actions with a lock date.
- The exports in the real Postman, Insomnia and Bruno; the report files in Microsoft Excel, Word and Acrobat.
- A job's log from GitHub: it needs a token.
- GitLab against a real project.
- A real Sync, by the button or by the clock.
- The Bangla, by a second person.
