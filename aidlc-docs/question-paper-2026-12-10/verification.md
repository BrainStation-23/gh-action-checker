# Verification

Run on 2026-12-10 on a copy of the repo with invented learners (scratch folder, not committed).

| ID | Check | Result |
|---|---|---|
| QP-1, QP-5 | `site_data.py` writes `modules/hr/problem-statements.md`: three briefs with the brief, task, needs, UI and UX, open questions; no user story or acceptance criterion written for the learner | pass |
| QP-8, QP-9 | Junior: start, 6 needs (5 with examples), 4 UI lines (3 with examples); mid: short start, 6 needs (4 with examples), 5 UI lines; senior: no start, 6 needs and 2 UI lines with no examples, 3 open questions | pass |
| QP-3 | Paper page at 1440 and 390: no sideways scroll, maker beside the paper on wide screens and first on a phone; unticking a project or a part updates the preview; no console error | pass |
| QP-4 | PDF from the page's data: starts `%PDF-1.4`, opens in macOS Preview (sips render), 10 A4 pages with page numbers for the full paper, 2 for one project with no extra parts | pass |
| QP-4 | Excel: every zip part parses as XML; macOS Quick Look shows the Paper sheet with bold headings; six sheets | pass |
| QP-4 | Text: 78 columns, numbered instructions and needs with their examples | pass |
| QP-6 | Guide story slide fits one screen at 1440 with six needs; reader opened with `from=paper` goes back to the paper | pass |
| QP-4 | Opened in Microsoft Excel itself | not run |
