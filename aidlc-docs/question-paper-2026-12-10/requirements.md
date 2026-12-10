# Question paper: stories in plain words, a paper page, PDF, Excel and text downloads

Asked on 2026-12-10: make the writing clearer, so a trainee, a junior, a mid and a senior all read it the same way;
show the stories that are given as questions in story form, professional, with clear and minimal instructions; build
another page from the guide for them; at the end of the day, generate the question paper for the projects from that
page as PDF, Excel and text, on demand.

| ID | Requirement |
|---|---|
| QP-1 | Each project in `modules/<key>/guide.yml` is a brief the way a product owner receives it: who uses it, the business and what went wrong (real incidents, every person and company invented), the task with what it must include, what they ask for (one plain sentence each, an example where it helps), how it should feel to use, open questions to answer in the SRS, and what is out of scope. It never writes the BRD, PRD, epics, user stories, acceptance criteria or QA checkpoints: the learner derives them with BMAD, and is judged on them. |
| QP-2 | `config/guide.yml` holds what every paper shares: a title, a lede, numbered instructions (one action each, an example where a line could be read two ways) and the words a trainee may not know. A module adds its common list and its own words. |
| QP-3 | `docs/paper.html`: the module's paper in the site's look (instructions, every project, how it is marked, must and must not, words) with a maker beside it: pick projects, date, deadline, and which parts to include. The preview follows the choices. Light, dark, phone; Paper link in every bar. |
| QP-4 | Download as PDF (A4, page numbers, Courier so every reader shows it), Excel (.xlsx with Paper, Projects, Needs (needs and UI and UX lines), You decide, Rules and Words sheets, empty columns for the trainer to fill in) and text (78 columns). Built in the browser at the press of a button from the page's data: no library, no server, nothing sent anywhere; works from disk too. |
| QP-5 | `modules/<key>/problem-statements.md` is the same paper as markdown, written by `scripts/site_data.py` from the guide data, so the story is written once. The site workflow commits it; new modules no longer copy a template for it. |
| QP-6 | The candidate guide reads the same needs on its story slides and links to the paper; `brief.md` is called the detailed spec, so "brief" means one thing; the reader goes back to the paper when opened from it. |
| QP-7 | Level and time on the paper come from `module.yml`; marks and the pass rule from the module's scoring rules. |

Asked next: add UI and UX expectations to each task; do not write user stories, since learners generate them with
BMAD; write each story the way a product owner receives the requirement, so the learner can be judged on deriving
the BRD, PRD, epics, acceptance criteria, user stories and QA checkpoints; explain more for a junior, balance for a
mid, explain less for a senior.

| ID | Requirement |
|---|---|
| QP-8 | Every project lists how it should feel to use: screens (feedback on the form, errors beside the field, empty and loading states, phone and keyboard) or, with no screen, the API and the letters (clear errors, one call per screen, Swagger examples, both languages). |
| QP-9 | Depth by level: the junior brief has the most context, a "How to start" that names the documents in order and an example for most needs; the mid brief is balanced, with a short start and examples only where a rule is tricky; the senior brief is short, has no start, almost no examples and more open questions. |
| QP-10 | The shared instructions name the BMAD order (BRD, PRD, epics, user stories with acceptance criteria, QA checkpoints) with one worked example from need to QA checkpoint, and the words explain each document. |
