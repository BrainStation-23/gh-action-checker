# React app · requirements

The results site again as a FastAPI and React app: the same features, easier to maintain, in English and Bangla.

| ID | Requirement |
|---|---|
| RA-1 | FastAPI serves the data and the built React pages. No database, no login, one process. |
| RA-2 | Six pages: results, learner, how it works, guide, question paper, document reader. Every feature of `docs/` is kept, except the 3D view of the map, which the new diagram replaces. |
| RA-3 | Nothing shown is fixed in the code: results, guide, paper and documents are read from the repo's files, words from `codes/backend/lang/`. An open page follows a file change without a reload. |
| RA-4 | English and Bangla: every label, the guide and the question paper. Repo documents and tool messages stay in English. |
| RA-5 | How it works: one diagram of a run, where line width is marks, bar length is the time limit and a dashed line is optional. |
| RA-6 | Light and dark; usable from 375 px with no sideways scroll; every control named and reachable by keyboard. |
| RA-7 | Reports, the paper and the instructions download as PDF, Excel, Markdown and text, made in the browser. |
| RA-8 | `docs/`, `scripts/`, `config/` and `modules/` do not change, so no learner is checked again. |
