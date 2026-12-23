# The results app · requirements

The results site as a FastAPI and React app, in English and Bangla. One folder for the whole build, from 22 to 24 December 2026.

| ID | Requirement |
|---|---|
| RA-1 | FastAPI serves the data and the built pages: no database, no login, one process. Every feature of `docs/` is kept, except the 3D view of the map. |
| RA-2 | The app lives in `codes/` and `docker/`. The checker (`scripts/`, `config/`, `modules/`, `starter/`, the workflows) and `docs/` do not change for it. Two things do change `scripts/` and `config/`: the lock date (RA-28) and two modules in one repo (RA-41). |
| RA-3 | Nothing shown is fixed in the code: marks, guide, paper, documents, words, icons, tools and hosts come from files, through the API. An open page follows a change without a reload. |
| RA-4 | English and Bangla have the same words. Repo documents and tool messages stay in English. |
| RA-5 | Closed lists are defined once in Python and generated for TypeScript. Types are strict on both sides. |
| RA-6 | Light and dark, usable from 375 px with no sideways scroll, every control named, on the keyboard and with an icon, one 1 px edge in every state. Less motion and less transparency for readers who ask for it. |
| RA-7 | Git history is read with plain git from a bare copy. Learner code is never run and never checked out. |
| RA-8 | AI use is shown with its proof: tool, model, prompts, documents, instructions followed and missed, claims the repo does not back up. A guess is labelled as one, and no trace is never worded as "not used". |
| RA-9 | Everything a code host gives for free: code at any branch, who wrote a line, the last change of each file, commits, branches, tags, pull requests, issues, runs with jobs, steps and logs. |
| RA-10 | One interface for every code host. GitHub is the default; another host is configuration. |
| RA-11 | Every technology a repo uses shows with its logo, in rows, filters, comparison, charts and reports. The list covers what is used around the world, and a new one is one line, its meaning and a logo. |
| RA-12 | Reports in every combination of columns, filters, groups and totals, one or several in a file, in nine formats. |
| RA-13 | One search over people, modules, projects, instructions, rules, terms and documents, from one saved file that one command writes. |
| RA-14 | A home page, and a menu at every width that says where each thing is. A trail of steps over every page leads back, and on a learner's page the choice of learner stays in sight while the page scrolls. |
| RA-15 | Full names in place of short ones. Each term is explained in a callout, from one YAML file; cut text shows in full there. |
| RA-16 | Loading shows the page's own cards, each grey line where its text will stand; a page that is ready shows at once. When the server is down, a page says which part and comes back by itself. |
| RA-17 | One container with CPU, memory and process limits, on 127.0.0.1, not root, read-only, no capabilities, images by digest, packages by hash. Sync, retries, waits and limits are set in `docker/.env`. |
| RA-18 | Gitleaks passes on the whole history and on the files. Ignore files cover secrets, caches and agent tools. |
| RA-19 | Nothing scrolls under a bar in plain sight, and no page leaves a large empty area beside its content. |
| RA-20 | Files, packages, icons, words and styles nothing uses are gone. |
| RA-21 | Graphs are soft: round edges, no hard outlines, and a share wears a colour between a cool sky and a warm dawn. Status is a dot or a soft wash, with a word or an icon beside it. |
| RA-22 | Numbers, times and technologies are whole words in Bangla too, never cut to a letter. |
| RA-23 | Google's page speed test gives 100 for speed, access and good practice on the main pages, as a phone and as a desktop. |
| RA-24 | The site takes many modules and many people: every page chooses a module and a person, and lists filter, sort and turn pages. |
| RA-25 | One broken card never breaks a page. It says in its own place what went wrong, with an icon and a button to try again; the rest works on. A broken line in a file of the repo is named and left out, or the last good answer stays. |
| RA-26 | Each line of the server's log answers when, who, what, where and why, and carries the number of the question. It names no learner and no secret. The log's channels (stderr, file, syslog, off) and the store (file, sqlite, redis, memory) are chosen in `docker/.env`. |
| RA-27 | Health addresses: `/api/health/live` says that the program runs, `/api/health/ready` that the marks can be shown, `/api/health` how each part is. |
| RA-28 | An optional lock date for a module or one person. After it later pushes change no result, and neither do changes of the checker itself; the site shows the date and how many commits came later. |
| RA-29 | A Growth page shows how a repo grew, commit by commit, with measured signs. |
| RA-30 | Two drawn reports, of a group and of one student, each saved in the nine formats of RA-12. |
| RA-31 | The API page shows every address with every status, examples and edge cases over invented data, and gives files for Postman, Insomnia and Bruno. |
| RA-32 | More kinds of evidence of AI use, each marked sure, likely or a hint, with the command that shows it. What the site checks by itself never changes a mark. |
| RA-33 | A page breaks the checker down: what each step does, with which tool and limit, and how each part is found out. |
| RA-34 | One look: liquid glass, soft sky-to-dawn colours, a footer and a floating bar. |
| RA-35 | Numbers, graphs and lists move to their new values instead of jumping, in about 0.6 s, and not for readers who ask for less motion. |
| RA-36 | One type scale for every page, in both languages. |
| RA-37 | A page at rest costs the processor next to nothing: nothing moves without an end, and nothing is drawn out of sight. |
| RA-38 | Averages for each module and over all of them, worked out from the results on every change. A module somebody did not hand in is left out, or counts as 0 when asked. The home page shows a module's average only for three people or more, and never anyone's own marks. |
| RA-39 | A number is filtered with a slider of two knobs over the spread of the rows, or by typing the figures; every option of a filter has its icon. |
| RA-40 | An open list stands over every bar and note, inside the window, and makes no page longer. The end of a page is still: nothing moves when the reader scrolls on. |
| RA-41 | One repo may hold two modules, each on its own branch, in its own folder, or both. Marks, history, runs and search tell them apart. |
| RA-42 | The page that breaks the checker down tells the rules of every step: when it passes, passes in part, fails or gives no result, and what that is worth. Limits come from the checker's own settings. |
| RA-43 | What passing takes is one place in `config/scoring.yml`: `pass:`, the percent needed (60), and the items needed in full (no secrets). A module sets its own number in `scoring:`. The app reads it live: another number changes who passed on every page and in every report, with no new check and no other mark. |
| RA-44 | Nothing syncs by itself until it is asked to: `AUTO_SYNC` is off by default. A reader turns Sync on in the header for their own page and picks the pace, or presses a button once. All of it is set in `docker/.env`. |
| RA-45 | One person's trouble stops nobody else: a repo that cannot be looked up, or an entry typed wrong, is named in the run, and all the others are checked. |
| RA-46 | Every row of the results shows the branch that was checked, and leads to that person's branches. The results can be narrowed to one or more branches; with one for everybody there is no such filter. |
| RA-47 | A page left open keeps no more than it needs: old answers are let go. |
| RA-48 | The checker reads a project's documents where they really are: in the project's own folder and at the top of the repo, under the names teams give them. What belongs to another project is left out, unless the entry names it with `docs:`. |
| RA-49 | The rules a learner reads and the checks that run say the same. Nobody loses a point that passed before because of it. |
| RA-50 | A project and a branch stand as small capsules, each with its own sign, wherever work is named: results, a learner, activity, growth, runs, home and reports. Pressing one shows all that share it. |
| RA-51 | A learner's page changes to another of that person's projects, and to another branch of the repo, and keeps the tab. Activity and AI are counted anew for the branch. The marks stay those of the branch that was checked, and the page says so. |
| RA-52 | The filters of a page come from its data. One with a single value is not offered, and every option says how many it leaves. |
| RA-53 | Long pages name their parts in the floating bar, also the guide, the paper and the reports. The rules can be searched. |
| RA-54 | Growth opens on the branch the marks are for; the fuller branches follow. |
| RA-55 | A mark says why it was lost, in the words of the tool that decided it: the reason of a failed build, install or test, and what a security or lint tool found and where. A secret itself is never shown. |
| RA-56 | What the checker's machine or a download server did wrong is no fail: the check has no result and runs again. |
| RA-57 | A failed install does not hide the tests, and one failing part does not hide the others. A linter that forces a style nobody asked for is off, and a made-up value in a test file is no secret. |
| RA-58 | Every project has its number and its name, "Project 1 (Leads and Pipeline)", in one form on every page. A branch in a filter shows whose it is, and a name typed there finds it. |
| RA-59 | Wherever a repo is named, a link opens it at its host, on the branch that was marked. The code pages use the whole width, and the list of files can be put away. |
| RA-60 | Every graph has a "?" that says what it shows, how to read it and what to do with it, in both languages. |
| RA-61 | The pages opened lately can be cleared, one by one or all. |
| RA-62 | The app is set in Allo, its code in MesloLGS Nerd Font and its Bangla in Potro Sans Bangla. The files the server writes stay in Geist. The dark theme is near black with one quiet wash. |
| RA-63 | A report file reads like a report: lying pages with a head, page numbers, the main figures and graphs, columns as wide as their words, coloured results, projects by number and name, local time. PDF, Word, Excel and HTML look alike. |
| RA-64 | A project is a sign in its own colour beside its name. The branch, the commit and the way to the repo stand in one quiet capsule, in the face of code, the same on every page. |
| RA-65 | All tables wear one look: a quiet band for the names of the columns, lines that stop before the edge, a round pane for the row under the pointer, a short level under each mark. |
| RA-66 | An orb on the first page says how the last run of the checker went, or that one is going on, and opens it. A red run whose marks were saved counts as done. It never shows a mark, and it stands still under reduced motion. |
| RA-67 | The orb is `voice-ring`, and the light over a loading shape is `skullet`'s. A choice of a few wears the lens of Liquid Glass UI (copied into `src/vendor/liquid-glass`), which loads at the first move of a mouse; without WebGL 2, on a track that scrolls or under reduced motion the plain thumb stays. |
| RA-68 | Export, copy and sync show what they are doing, after beUI; the bar of a sync, after BoardUI. All of these are MIT. |
| RA-69 | CodeQL's levels are read from the rule packs in its SARIF, so an error counts as one. Paths in `QUALITY_EXCLUDE` are left out. What it found is kept and shown rule by rule, with the first five places of each. |
| RA-70 | `QUALITY_MAX_ERROR_PERCENT` (5) is the share of a language's files that may hold a CodeQL error; the page tells the share found. `QUALITY_MAX_ERRORS` stays as a limit by number, off by default. |
| RA-71 | CodeQL is a mark of its own (5), in the place of SonarCloud, which is off and cost everyone 5. Code quality (10) is complexity and copies. A module that is switched off is not checked, but its saved results get the marks of the present rules. |
| RA-72 | No two technologies wear the same picture, and a test says so. One with no logo that is free to use has a sign drawn for this app, which is not its maker's logo. |
| RA-73 | The menu, the phone's bar and every strip of tabs wear the lens too. The bar at the foot does not: what is chosen there changes with every scroll. |
| RA-74 | A name in the code says what it holds. Names of one or two letters are refused, by the linter in the frontend and by a test in the backend; a place (`x`, `y`) and whole short words are not. |
| RA-75 | What two places need is written once: shapes, sums, stores and the props of the activity parts in the frontend; patterns, table lines and the interfaces of the sources in the backend. |
| RA-76 | Sync in the header looks like its neighbours while it is off. On, it is soft green, and a ring round its sign runs down to the next look. The bar does not move when it is switched. |
| RA-77 | Every page is measured with Lighthouse, as a phone and as a desk. |
| RA-78 | Search makes its texts ready once and draws again only the rows that changed. It also finds the addresses of the API, the settings, and a person's tabs by a name and a word such as "commits". A word with a slip is matched by its title first. |
| RA-79 | The API's own description says what each address does now: every file type, what search holds, which addresses only the site's own pages may use, and the ETag. |
| RA-80 | The menu answers the press itself. The page is there as soon as it is drawn, without a picture of the window. One that takes longer than 140 ms shows its own shimmer; a quick one never does. The menu's pages are fetched ahead while the browser rests, unless the reader saves data. |
| RA-81 | Every font is a file of the project, cut to the signs it needs, with its licence beside it. No page asks another site for one, and a server needs none installed. |
| RA-82 | The top bar and the footer bend what passes behind their rim. In the footer a drop of glass goes to the link under the pointer. Where the browser cannot bend, the glass stays frosted. |
| RA-83 | The letters of the home page's headline grow heavier near a mouse, in English and in Bangla. The first and the last letter feel a mouse beside the line as the others do. It rests when the reader asked for less motion. |
| RA-84 | A page of the menu opens block by block: each rises 10 px and appears in 380 ms, 30 ms after the one above it. What lies below the window is simply there, and nothing moves for a reader who asked for less motion. |
| RA-85 | The browser takes a picture of the window only when something travels: a face to its page, a row to its new place, a change of language or theme. |
| RA-86 | While the server reads the repos, an answer that came back the same is not drawn again. |
| RA-87 | The sync panel is one plain surface: the switch, four short choices in one row, two things to do, and the time of the last update. What is being read says so in its own row. |
| RA-88 | What a page lets you choose first, a module or a kind of report, stands in one bar with the way to the page. On a phone it is the second row of the same bar. |
| RA-89 | A tab answers a press at once, before the page has changed: its lens lands within 200 ms and rests within half a second. No picture of the window is taken for such a choice. |
| RA-90 | On the light ground a control under the pointer or chosen has a pale edge, not a dark line. A callout is frosted glass. A button whose sign alone does not say what it does carries its words. |
| RA-91 | A file or commit of a learner's repo cannot hold the server up, and no control character of one reaches the log. |
| RA-92 | `make up` is production and `make dev` development. They run beside each other, and every container has caps on memory, processor and processes. |
| RA-93 | `make lint` runs the rules of SonarLint on the pages and Ruff on the backend, and passes without a warning. |
| RA-94 | The site can be installed as an app on a phone and a desktop, under its own name and icon. It opens without a network and says so. It never shows a saved mark as if it were the present one. |
| RA-95 | Lighthouse gives every page 99 or 100 for speed on a phone, and 100 for accessibility and good practice. |
| RA-96 | A date in a report reads like one, on the page and in every file for people: "23 Dec 2026, 23:49", in the words and digits of the language, on one line. CSV and Excel get dates they can sort, JSON and YAML full stamps. A moment told in UTC is shown by the clock of the place, and a file says which clock that is. |
| RA-97 | The PDF and the web page a report is saved as wear the faces of the site and hold them inside. Word and Excel files name Arial, which every program has. |
| RA-98 | The server makes every file that can be saved: the reports, the results of a learner or of many, the question paper, its instructions and the deadline. Each is UTF-8 and in the language of the page. Results and papers come as PDF, Word, Excel, web page, Markdown and text. |
| RA-99 | A phone has one button for the menu, in reach of the thumb. The menu opens over it and shows every page and document at once, without scrolling. The room this leaves at the top goes to the language and the theme. |
| RA-100 | The documents stand under Help and in the menu, and the one that is open is marked. |
| RA-101 | Search saves files too: the results of a module or of all, the question paper, its instructions and the group's report, in every format. It lists the two drawn reports and the parts of the page on screen, and says of each report what is in it. |
| RA-102 | No component holds a style. A look is a class in `src/styles/`; a number of the data reaches the style sheet as a variable, through `measured()`. Lint refuses a `style` attribute. |
| RA-103 | A closed list is written once, in `app/enums.py`, and used by both sides. What an answer looks like is written once, in `src/lib/dto/`; `make types` asks the real app over invented data and fails when an answer and its type differ. |
