# The results app · plan

How the parts work together is in `ARCHITECTURE.md`. State on 24 December 2026: **built** means the code is there; what was
checked is in `verification.md`. Steps 1 to 37 are pushed (`66ed338`); steps 38 to 45 are not committed yet.

## Steps

| # | Step | For | State |
|---|---|---|---|
| 1 | FastAPI and React app with every feature of the old site, in two languages | RA-1 to RA-6 | built |
| 2 | Git history, AI use, technologies, code host with runs and logs | RA-7 to RA-11 | built |
| 3 | Reports, search, home, menu, terms, loading shapes, outage page | RA-12 to RA-16, RA-19 to RA-22 | built |
| 4 | Container, settings, secrets, ignore files | RA-17, RA-18 | built |
| 5 | Many modules and people; a card that breaks alone | RA-24, RA-25 | built |
| 6 | Log with channels, stores, health addresses | RA-26, RA-27 | built |
| 7 | Lock date in the checker and on the site | RA-28 | built; not seen in a real run |
| 8 | Growth page | RA-29 | built |
| 9 | Drawn reports of a group and a student | RA-30 | built |
| 10 | API page with examples and files for other tools | RA-31 | built; files not opened in those tools |
| 11 | More evidence of AI use, the site's own checks, the breakdown of the checker | RA-32, RA-33 | built |
| 12 | Liquid glass, footer, floating bar, moving numbers and lists, one type scale | RA-34 to RA-36 | built |
| 13 | Speed: first load, scrolling, a page at rest | RA-23, RA-37 | built; numbers in `verification.md` |
| 14 | Documents: `DEPLOY.md`, `SECURITY.md`, `docker/.env.example`, this folder | all | built |
| 15 | Two modules in one repo: `folder:` for the checker, branches and runs apart in the app | RA-41 | built; not seen in a real run |
| 16 | The CRM list with those who handed in and their branches; the HR module locked | RA-28, RA-41 | pushed on 23 December; the run was not seen |
| 17 | Averages for each module and for all | RA-38 | built |
| 18 | Slider for numbers, icons in every filter | RA-39 | built |
| 19 | Open lists over every bar; the still end of a page | RA-40 | built |
| 20 | Last checks | all | see `verification.md` |
| 21 | Commit and push. The push starts a run: CRM for the first time, HR only where a waiting recheck asks | all | done on 23 December |
| 22 | The rules of every step on the page that breaks the checker down; faults a second reading found | RA-38, RA-39, RA-42 | built |
| 23 | One pass number for the marks, read live by the app | RA-43 | built |
| 24 | Sync off by default, one switch and a new menu | RA-44 | built |
| 25 | A look-up that breaks, or an entry typed wrong, costs only that person | RA-45 | built |
| 26 | The branch in every row of the results, on a phone too, and a filter for it | RA-46 | built |
| 27 | A limit on the answers a page keeps | RA-47 | built |
| 28 | Two CRM branches checked by hand against the rules: why their documents were not seen; the checker, the settings and the rule texts put in line | RA-48, RA-49 | built; the marks change with the next run |
| 29 | Project and branch as capsules everywhere, with links and filters | RA-50, RA-52 | built |
| 30 | Project and branch chosen on a learner's page; one branch counted by itself | RA-51, RA-54 | built |
| 31 | Parts of the guide, the paper and the reports in the floating bar; the rules searched | RA-53 | built |
| 32 | Why a mark was lost, second tries, no fail for the checker's own faults | RA-55 to RA-57 | built |
| 33 | One form for projects and branches, links to every repo, a "?" on every graph | RA-58 to RA-61, RA-64 | built |
| 34 | Report files that read like reports | RA-63 | built |
| 35 | One look for tables, the orb, export and copy that show what they do | RA-65, RA-66, RA-68 | built |
| 36 | CodeQL's levels read from its rule packs, and what it found kept rule by rule | RA-69 | built |
| 37 | CodeQL a mark of its own in the place of SonarCloud; a share of files may hold an error | RA-70, RA-71 | pushed; the result of the run is not compared yet |
| 38 | A picture of its own for every technology | RA-72 | built |
| 39 | Names that say what they hold, shared types, nothing written twice | RA-74, RA-75 | built |
| 40 | A faster search with more in it; the API's own description brought up to date | RA-78, RA-79 | built |
| 41 | The lens in the menu, the tabs and the footer; glass that bends | RA-67, RA-73, RA-82 | built |
| 42 | Fonts as files of the project | RA-62, RA-81 | built |
| 43 | Menu, page change and scrolling made faster, measured with Lighthouse | RA-77, RA-80, RA-84 to RA-86 | built |
| 44 | A calm sync panel; a headline that feels the mouse in both languages | RA-76, RA-83, RA-87 | built |
| 45 | Choices in one bar with the way to the page, a quick lens, pale edges, frosted callouts | RA-88 to RA-90 | built |
| 46 | Alpine image, newest npm, weekly updates, patterns that a file cannot slow down | RA-91 | built |
| 47 | Development and production from one Dockerfile, caps on each container, the rules of SonarLint and Ruff on both sides | RA-92, RA-93 | built |
| 48 | The site as an app: manifest in both languages, icons, a page for when the network is gone | RA-94 | built |
| 49 | Dates in words and in one time, the faces of the site in the report files, a calmer Word file and workbook | RA-96, RA-97 | built |
| 50 | The files of the results and the question paper made on the server, in both languages; the writers in the browser taken out | RA-98 | built |
| 51 | One menu button on a phone, a menu seen at once, the documents under Help; search that saves files and knows the parts of the page | RA-99, RA-100, RA-101 | built |
| 52 | The styles of the components moved into classes; the words of both languages checked on the pages | RA-102 | built |
| 53 | Shared lists and shapes used by both sides, each answer held against its type | RA-103 | built |

## Where each part is

`app/`, `resources/` and `tests/` are in `codes/backend/`; `src/`, `build/` and `public/` in `codes/frontend/`.

| Part | Where |
|---|---|
| Start, routes, API | `main.py`, `app/{web,watch,routes,api,api_repos,api_docs,api_upkeep}.py` |
| Files of the repo as answers | `app/modules/site/` |
| Git history, AI use, growth, technologies | `app/modules/activity/`, `resources/config/{activity,ai-tools,ai-ways,ai-logs,ai-insight,tech}.yml` |
| Code host | `app/modules/host/`, `resources/config/hosts.yml`, `src/lib/host/` |
| Table reports | `app/modules/reports/{sets,files}/`, `src/modules/reports/` |
| Drawn reports | `app/modules/reports/digests/`, `src/modules/reports/components/digest/` |
| API page and its files | `app/modules/apidoc/`, `src/modules/api/`, `make api-examples` |
| Search | `app/modules/search/`, `make index`, `src/modules/search/` |
| Log, stores, health | `app/support/{journal,channels,stores,health}.py` |
| Lock date | `scripts/{submissions,state,matrix,checks}.py`, `app/support/locks.py`, `src/components/ui/lock.tsx` |
| Breakdown of the checker | `resources/config/how.yml`, `app/modules/site/how.py`, `src/modules/how/` |
| Two modules in one repo | `scripts/{submissions,checks}.py`, `app/modules/site/shares.py`, `runs_of` in `app/modules/host/facts.py` |
| Averages | `src/lib/joined.ts`, `src/modules/results/components/Averages.tsx`, `src/modules/learner/components/InModules.tsx` |
| Project and branch | `src/lib/{uses,branch,scope}.ts`, `src/components/ui/{work-tags,work-filters}.tsx`, `src/modules/learner/components/{Marked,Scope}.tsx` |
| What the checker takes for a project's documents, second tries | `scripts/{documents,one_folder,ignore_check,env_files,second_try}.py`, `config/{rules.yml,settings.conf}` |
| Slider, open lists | `app/modules/reports/scale.py`, `src/lib/{range,over}.ts`, `src/components/ui/range.tsx` |
| Terms and words | `resources/config/glossary.yml`, `resources/lang/` |
| Pages | `src/app/routes.tsx` lists them, `src/modules/<page>/` holds each, `build/page-css.ts` keeps its CSS to itself |
| Cards that break alone | `src/components/ui/{safe,trouble}.tsx`, `src/lib/faults.ts` |
| Look and charts | `src/styles/`, `src/components/charts/` |
| Lens, tabs, the joined bar | `src/vendor/liquid-glass/`, `src/lib/glass.ts`, `src/components/ui/{segments,strip,joined}.tsx`, `src/app/trail.tsx` |
| Page change | `src/lib/{router.tsx,unfold.ts,pictures.ts}` |
| Sync | `src/app/{live-menu,sync}.tsx`, `src/styles/sync.css` |
| Fonts | `src/fonts/`, `resources/fonts/` |
| Loading, first load, outage | `src/app/{bones,outage}.tsx`, `src/components/shapes/`, `build/page-links.ts`, `public/{theme,sw}.js` |
| Container and server | `docker/`, `DEPLOY.md` |
| Lint and unused code | `tools/lint/`, `make lint` |
| Answers and their types | `src/lib/dto/`, `codes/backend/tests/answer_types.py`, `tools/answers/`, `make types` |

The old site in `docs/` stays while GitHub Pages serves it: `site.yml` and `check-all.yml` write its data, and the report
scripts take their fonts and styles from it.
