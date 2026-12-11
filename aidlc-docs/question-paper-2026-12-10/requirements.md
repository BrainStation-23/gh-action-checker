# Question paper: stories in plain words, a paper page, PDF, Excel and text downloads

Asked on 2026-12-10: make the writing clearer, so every reader, new or experienced, reads it the same way;
show the stories that are given as questions in story form, professional, with clear and minimal instructions; build
another page from the guide for them; at the end of the day, generate the question paper for the projects from that
page as PDF, Excel and text, on demand.

| ID | Requirement |
|---|---|
| QP-1 | Each project in `modules/<key>/guide.yml` is a brief the way a product owner receives it: who uses it, the business and what went wrong (real incidents, every person and company invented), the task with what it must include, what they ask for (one plain sentence each, an example where it helps), how it should feel to use, open questions to answer in the SRS, and what is out of scope. It never writes the BRD, PRD, epics, user stories, acceptance criteria or QA checkpoints: the learner derives them with BMAD, and is judged on them. |
| QP-2 | `config/guide.yml` holds what every paper shares: a title, a lede, numbered instructions (one action each, an example where a line could be read two ways) and the words a trainee may not know. A module adds its common list and its own words. |
| QP-3 | `docs/paper.html`: the module's paper in the site's look (instructions, every project, how it is marked, must and must not, words) with a maker beside it: pick projects, date and deadline; the preview shows only the chosen projects among the shared parts. Light, dark, phone; Paper link in every bar. |
| QP-4 | Download as PDF (A4, page numbers, Courier so every reader shows it), Excel (.xlsx with Paper, Projects, Needs (needs and UI and UX lines) and You decide sheets, empty columns for the trainer to fill in) and text (78 columns). Built in the browser at the press of a button from the page's data: no library, no server, nothing sent anywhere; works from disk too. |
| QP-5 | `modules/<key>/problem-statements.md` is the same paper as markdown, written by `scripts/site_data.py` from the guide data, so the story is written once. The site workflow commits it; new modules no longer copy a template for it. |
| QP-6 | The candidate guide reads the same needs on its story slides and links to the paper; `brief.md` is called the detailed spec, so "brief" means one thing; the reader goes back to the paper when opened from it. |
| QP-7 | Level and time on the paper come from `module.yml`; marks and the pass rule from the module's scoring rules. |

Asked next: add UI and UX expectations to each task; do not write user stories, since learners generate them with
BMAD; write each story the way a product owner receives the requirement, so the learner can be judged on deriving
the BRD, PRD, epics, acceptance criteria, user stories and QA checkpoints; explain more in project 1, balance in
project 2, explain less in project 3.

| ID | Requirement |
|---|---|
| QP-8 | Every project lists how it should feel to use: screens (feedback on the form, errors beside the field, empty and loading states, phone and keyboard) or, with no screen, the API and the letters (clear errors, one call per screen, Swagger examples, both languages). |
| QP-9 | Depth by project: the project 1 brief has the most context, a "How to start" that names the documents in order and an example for most needs; the project 2 brief is balanced, with a short start and examples only where a rule is tricky; the project 3 brief is short, has no start, almost no examples and more open questions. |
| QP-10 | The shared instructions name the BMAD order (BRD, PRD, epics, user stories with acceptance criteria, QA checkpoints) with one worked example from need to QA checkpoint, and the words explain each document. |

Asked next: a download holds only what was chosen, with no name field and less empty space.

| ID | Requirement |
|---|---|
| QP-11 | Every download, for one, several or all projects, holds the paper's title (with the date and deadline when set) and the chosen projects as the page shows them, nothing else: no name or repo field, lede, instructions, marking, rules or words, and no page break between projects. The maker has no Include choices. |

Asked next: the instructions every project shares as a download of their own, and Markdown as a format.

| ID | Requirement |
|---|---|
| QP-12 | The maker has an "Instructions only" download: the title, the date and deadline when set, the numbered shared instructions with their examples, the module's own list and the shared rules, and no project (grouped since QP-15). |
| QP-13 | Projects and instructions both download as Markdown too (.md: headings, numbered and bulleted lists, examples in italics, Markdown characters escaped), beside PDF, Excel and text. |

Asked next: no date in a download; one set of instructions with the rules merged in, clearer where it was vague
(any database; Docker only if used), and every common point a learner needs: tests of each kind, the files that hold
them, regression, the allowed stacks, the submission format.

| ID | Requirement |
|---|---|
| QP-14 | A download shows no date; the deadline only when set. The maker has no date field and file names carry no date. |
| QP-15 | The shared instructions are one list in groups (Before you start, Plan before code, Build, Test, Code and Git, Hand in), with the must, should and never rules merged in, then the module's own group ("Every HR project"). They name the allowed stacks, say any database with migrations and seed data, Docker compose only when Docker is used, sign-in, input checks, paging, UTC, unit, API, UI and regression tests with their folders, config and fixtures, and the SUBMISSION.md fields. The page and every download show the same groups. |

Asked next: drop "How it is checked"; show a full SUBMISSION.md sample and say where it lives; write out the allowed
stacks.

| ID | Requirement |
|---|---|
| QP-16 | No "How it is checked" group. "Hand in" says SUBMISSION.md is at the repo root beside README.md (already in the starter), explains every field, has a table of what to write in each field (name, repo, project, track, stack, parts, path, ref, install and test), and shows the starter's SUBMISSION.md filled in (invented learner and repo) with its permitted stack names table. The project starts with AWS AI-DLC (core-workflow.md, "Using AI-DLC, ..."), with BMAD writing the business documents inside its stages. The business documents are kept as .md (the starter's files, in place) and as Excel in aidlc-docs/. Every stack name, field, OpenAPI name, README heading, ignore rule and test command in the instructions matches config/stacks.yml, config/settings.conf and scripts/submissions.py and test_check.py. |
