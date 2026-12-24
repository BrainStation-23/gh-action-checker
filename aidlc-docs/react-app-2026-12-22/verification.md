# The results app · verification

State of 24 December 2026. The table below was made on 23 December, on the code of that day; where a later check gave another
number, the row says so. The sections with a date tell what was checked after it. What is committed is in `plan.md`.

## Checks

| Check | How | Result |
|---|---|---|
| Server tests | `make test` | 398 passed on 24 December |
| Strict types, generated lists | `make types` | clean in 139 Python files and the whole frontend on 24 December; the lists are up to date |
| Lint, unused code | `make lint` | 0 errors, 0 warnings on 24 December |
| Secrets, history and files | `make secrets` | the whole history and every file on 24 December: no leak |
| Words | a script | 2,139 keys on 24 December, the same in both languages and in the same order |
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
- The orb was seen in all its states with made-up answers: a run going on, passed, failed, and red with its marks saved.
- The glass lens was seen on its way in light and dark, English and Bangla, in headless Chrome. Not seen: Safari, Firefox, and a finger on a real phone.
- The export button was pressed for real; the busy sync was shown with a made-up answer.

## The signs of the technologies and the glass, checked 2026-12-24

- All 390 technologies were looked at in one sheet, on light and on dark. 11 groups shared a picture and Make wore the logo of Make.com; now each has its own.
- The lens was seen on its way in the menu, the learner's tabs and the phone's bar, in light and dark, in headless Chrome.
- On a processor slowed four times: the first visit weighs 357 KB as before, and the frames are as before (95 of 100 within 50 ms in the menu, 17 ms in the tabs).
- A result saved under older items keeps the decision made with them: 58.5% was shown as a pass for some hours, because SonarCloud had left the rules.

## Names, shared types, search and speed, checked 2026-12-24

- Names of one or two letters are gone from both sides, and a lint rule and `test_names.py` keep them out. Renaming a saved field broke `/api/host` once; it was found by asking the running site and is covered by the tests of the runs.
- Search, timed in Chrome on a processor slowed four times, from a key to the last change of the list: the middle time fell from 31 to 24 ms for a word, 36 to 24 ms for a word with a slip, 13 to 10 ms for two words. The matching alone: 0.32 to 0.09 ms, with a slip 9.5 to 0.9 ms.
- Opening the search takes as long as before (about 340 ms on that slowed processor): nearly all of it is the browser drawing the blurred page behind.
- Lighthouse, on a phone and on a desk, twelve pages: 99 or 100 for speed. Growth had 90 on a phone, because it asked for one of its answers late; it has 100 since; 100 for accessibility and good practice. The learner's page has 66 for search engines on purpose: people's marks are not to be listed. PageSpeed itself cannot reach this machine; Lighthouse is the engine behind it.
- The sync control was looked at on and off, in light and dark, in Bangla and on a phone. No real sync was started.

## The menu and the shimmer, checked 2026-12-24

- Six menu pages, on a processor slowed four times, before and after. From the press to the lit tab: 180 to 480 ms, now 8 to 19 ms. To a page that stands still: 583 to 856 ms, now 315 to 535 ms; one page took 744 ms once and 559 ms the other time.
- With an answer held back, the page's own shimmer came about 155 ms after the press, three times of three. Before, the old page stood there until the answer came. If the page's code is late too, the old page still stays until it is here.
- 100 views at 375 and 1440 px: none too wide, no error.

## The fonts, the glass and code, checked 2026-12-24

- Code, API examples and headers were looked at in light and dark at 1440 px, and a file at 375 px. A job's log was not: GitHub gave no more answers that hour.
- The cut MesloLGS Nerd Font is 18 KB a face, three faces, and comes only with a page that shows code.
- Pages of a second build were scrolled before and after the glass: the median frame stays 16.7 ms.
- The lock chip showed no date, because the page asked for another field than the server sends. It shows the date again.
- The guide's bottom bar was wider than a window of 1440 px. It now fits from 1101 px up; long names are cut, and the callout holds them whole.
- The bending of the glass is seen in Chromium only. Safari, Firefox and a real phone were not tried.

## Page changes, the sync panel and the headline, checked 2026-12-24

- React had the browser take a picture of the window at every press in the menu, with nothing to move. Without it, at 1728 px and twice the density, the late frames of five of the six presses went from 38 to 76 ms (95th percentile) to 17 to 32 ms, and to the home page from 110 to 18 ms.
- Lighthouse, speed: 100 on home, results and activity on a phone, 100 on home and results on a desktop. Accessibility is 100 on all but activity, which has 96: on a phone the bars of its run chart are 15 px wide, and 24 px is asked for.
- The sync panel was looked at in light, dark, English, Bangla, at 375 and 1200 px, off, on and while it reads. Its requests were faked; no real sync was started.
- The headline's first and last letters reach the full weight in both languages, and still feel a mouse 15 px beside the line.
- 397 backend tests, lint, both type checks and the search for secrets passed.

## The joined bar, the tab lens and the callouts, checked 2026-12-24

- The module and report choices stand in the bar of the trail on seven pages; six were pictured at 1100 px and 375 px, in Bangla dark and English light, the paper only in English at 1440 px.
- From a click until the lens lands: 126 to 180 ms (was 228 to 407 ms). Until it rests: 389 to 434 ms (was 1094 to 1311 ms). A module chip is marked after 7 to 8 ms (was 91 to 108 ms).
- 100 page views on 8770: none wider than the window, no errors.
- The arrow keys, a filter, the back button and the strip of reports were tried after the change of the lens: the address and the mark follow.
- 397 backend tests, lint, the types of the frontend and the search for secrets passed.
- Not checked: a real phone, Safari, Firefox.

## Versions and safety, checked 2026-12-24

- Python 3.15.3 on Alpine and Node 26.15.1 with npm 12.2.3. The image went from 356 to 175 MB. trivy finds no open fault in its system packages; Debian's had many without a fix. Pillow's one stays open, see `SECURITY.md`.
- npm audit, zizmor, actionlint and gitleaks found nothing. What semgrep marks was looked through and is meant to be so.
- 400 blank lines in a commit message held the reader up for 13 seconds, and twice as many about 20 times longer. Files that list packages had a milder form of it. Twelve kinds of hostile repo are now read in under 2 seconds each, and eleven saved repos give the same answer as before.
- Control characters no longer reach a line of the log. Files changed equally often keep their order after a restart.
- `scripts/serve.py`, the older local server, gave out a hidden file when the dot in its address was encoded, and answered HEAD without its host check. Mended on 2026-12-24: it looks at the file it would open, and HEAD is guarded like GET. `tests/test_serve.py` asks for it.

## Two builds, the rules of Sonar, the app, checked 2026-12-24

- `make dev` was started beside `make up`: both of its containers came up healthy, read-only and with no rights. A changed word of the backend was on port 8772 after 2 seconds, a changed file of the pages in the next answer. The pages first got "400 Invalid host header", because Vite put another name in the request; it keeps the asked one now. In use: 58 of 256 MB and 166 of 768 MB.
- SonarLint's Python rules ran over the 124 files of the backend, in its own language server, without an account: 38 findings, and 26 when it ran again after the mending. Every function counted as too complex was split, and nested conditions, two patterns and a cast were mended. Left on purpose: parameters a shared signature asks for, a few short texts written three times, `http` where the example is this machine, and the patterns it calls slow or complex. Those were timed on hostile files instead.
- The same rules run on the pages in `make lint`, with complexity as an error, and Ruff on the backend: 0 errors, 0 warnings.
- What was split draws the same: 4,000 random PDF layouts of the browser, 200,000 random Markdown lists, 11 saved repos, and the reports and files of the server beside those of the image before. The group PDF, whose file differs, is the same pixel by pixel.
- The app: Chrome names nothing that keeps it from being installed. Without a network it opens on the results page in English and on the home page in Bangla, and says the device is offline. The manifest is asked for with the login, so a proxy with a password lets it through; that was not tried behind a real one.
- Lighthouse, 11 pages on a phone and 4 on a desktop: 100 for speed on all. Right after a restart the first answer is slower: the API page had 88 and git and AI 84 that once, and 100 each time after it.
- Git and AI has 100 for accessibility on a phone, where it had 96. Panels not drawn yet were counted too short, so their links lay over the next panel; on a phone all are drawn now, at about 60 ms more work. The bars of the run chart are 24 px wide for a finger.
- Not checked: installing on a real phone, Safari and Firefox.

## Dates and faces of the report files, checked 2026-12-24

- Dates stood as "2026-12-23 23:49", weeks as "2026-W52", and the runs of GitHub were six hours behind the commits: their times are told in UTC and were shown as they came. The date a module was checked on could be a day early for the same reason. All of it goes through `app/support/say.py` now. `tests/test_dates.py` asks for each form in both languages, for the change of day, and that no machine date is left in a page or a Markdown file.
- Four reports and the group report were made on port 8770 from the real data in PDF, web page, Word, Excel, Markdown and CSV, in English and Bangla. The first pages of the PDFs, the web pages at 1,280 and 375 px and the Mac's preview of the Word and Excel files were looked at.
- The PDF has the title in Allo's display cut, what it was narrowed by as pills, and digits of one width in its columns. The web page holds its fonts as data and asks nothing of the network; a Bangla one is about 165 KB larger for it.
- Five Word files pass the official schema of the format. A font put inside a Word file was tried and taken out: the Mac's preview does not read it and showed Times.
- Not checked: the files opened in Word and Excel themselves, and on a phone.

## Files made on the server, checked 2026-12-24

- The results and the question paper used to be written by the page itself, and a Bangla PDF held pictures of the text. `app/modules/reports/documents/` writes them now; the writers in the browser are gone. The files that were on the server already came in Bangla when they were asked for.
- Results of one learner, of a group and of every module, the questions and the instructions were fetched from port 8770 in six formats and both languages, 60 files, and the deadline in both. All opened as valid UTF-8, with Bangla in the Bangla ones only. Names of people, repos, branches and files stay as they were written.
- The deadline file broke its lines by letters. A Bangla line could pass the 75 bytes the calendar format allows; it is broken by bytes now, never inside a letter.
- The first pages of seven PDFs and the Mac's preview of two Word files and a workbook were looked at. Five of the new Word files, and ten Word files of the reports after their change to Arial, pass the official schema.
- `tests/test_documents.py` asks for every document in every format and language, for unknown names and wrong dates, and that text from a repo is never a tag or a formula.
- Not checked: the files opened in Word, Excel and a calendar program.

## Finding one's way and search, checked 2026-12-24

- A phone had two buttons for one menu, and the menu ran past the window. One button is left, in the bar at the foot; the menu opens over it and shows every page and document at once. The language and the theme took the free place at the top.
- "pdf" found one instruction and the Reports page. It finds the results, the question paper and the group's report now, and saves the one that is picked.
- In the page, on port 8770, in both languages: the PDF of the questions, the Word file of the results, and a workbook picked in search were asked for in the language of the page and came with status 200. At first "excel" in Bangla opened the Reports page; a file is ranked by its kind now, and it was tried again.
- A part of the results page picked in search, at 1440 and 375 px: the page went to it.
- Menus and search were looked at in light English at 1440 px, dark English at 1024 px, light Bangla at 768 px and dark Bangla at 375 px, the bar at the top also at 320 px. For some seconds after a restart, while the server reads the repos, search shows its shape before its list.
- Not checked: a real phone, a screen reader.

## Styles in classes, both languages, shared shapes, checked 2026-12-24

- Every element of 32 pages, about 50,000 in each run, was recorded before and after the styles moved into classes: light English at 1440 px, dark Bangla at 375 px, both also while loading, and the drawn reports on paper. The comparison found that a printed report had lost its size of text, because page files cannot hold rules for the root of the page; the rules stand in `base.css` now. What is left are the steps of 5 degrees in the warm colours, the sign of a running check, which had lost its ring, and half pixels.
- `en.json` and `bn.json` have the same keys in the same order. On the Bangla pages the texts without a Bangla letter were listed: a button without a name, four sentences of the checker, its 18 causes of a failure and one line of the question paper were missing. They are there now, and `tests/test_said.py` asks for the Bangla of every cause and of every sentence of the guide. Names of tools, rules of CodeQL, files, branches and commits stay as they are.
- Every answer of the API was held against the type the pages read it as. That found a fault nobody had seen: "Who wrote it" in the code of a repo asked for a time under a name the server does not use, and the view broke. It is mended. 70 answers over the saved results were held against them as well: a part that is wrong and costs nothing came in a state the pages have no word for, and would have broken its card. The server names it "partial" now. `make types` holds 51 answers against their types from now on.
- One text of `config/guide.yml`, the step "Push", was cut at its comma because it was not in quotes. It has them now, and its Bangla is whole.
- RA-70 in a real run: the marks of all 13 repos came back as they had been worked out from the saved findings.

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
