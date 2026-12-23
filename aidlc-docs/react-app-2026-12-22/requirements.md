# The results app · requirements

The results site as a FastAPI and React app, in English and Bangla. One folder for the whole build, 22 and 23 December 2026.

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
