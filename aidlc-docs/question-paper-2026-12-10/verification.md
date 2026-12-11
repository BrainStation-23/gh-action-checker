# Verification

Run on 2026-12-10 on a copy of the repo with invented learners (scratch folder, not committed).

| ID | Check | Result |
|---|---|---|
| QP-1, QP-5 | `site_data.py` writes `modules/hr/problem-statements.md`: three briefs with the brief, task, needs, UI and UX, open questions; no user story or acceptance criterion written for the learner | pass |
| QP-8, QP-9 | Project 1: start, 6 needs (5 with examples), 4 UI lines (3 with examples); project 2: short start, 6 needs (4 with examples), 5 UI lines; project 3: no start, 6 needs and 2 UI lines with no examples, 3 open questions | pass |
| QP-3 | Paper page at 1440 and 390: no sideways scroll, maker beside the paper on wide screens and first on a phone; unticking a project or a part updates the preview; no console error | pass |
| QP-4 | PDF from the page's data: starts `%PDF-1.4`, opens in macOS Preview (sips render), 10 A4 pages with page numbers for the full paper, 2 for one project with no extra parts | pass |
| QP-4 | Excel: every zip part parses as XML; macOS Quick Look shows the Paper sheet with bold headings; six sheets | pass |
| QP-4 | Text: 78 columns, numbered instructions and needs with their examples | pass |
| QP-6 | Guide story slide fits one screen at 1440 with six needs; reader opened with `from=paper` goes back to the paper | pass |
| QP-4 | Opened in Microsoft Excel itself | not run |
| QP-11 | One project: 2 PDF pages, starting with the title, date and deadline, then the project; all three: 4 pages (was 10). Text and Excel hold the same; Excel has 4 sheets | pass |
| QP-12 | Instructions only: PDF, Excel, text and Markdown, each with no project | pass |
| QP-13 | Markdown for projects and instructions: headings, lists, italic examples, brackets and stars escaped; all 8 downloads made in the browser with the right types | pass |
| QP-14 | Downloads from the browser and the harness: no "Date" line in text, Markdown, PDF or Excel; deadline shown when set; file names hr-question-paper.* and hr-instructions.*; no date field in the maker | pass |
| QP-15 | Page, PDF (3 pages), Excel (one Instructions sheet with Group, No., Instruction, For example), text, Markdown and problem-statements.md show the same 8 groups, the HR group after Build; guide page still lists its rules (20 do, 12 don't) with no console errors | pass |
| QP-16 | Script check against the CI config: every stack name in the sample resolves in config/stacks.yml and every stack key is listed; sample parts resolve to php, vue, playwright; back-end list equals API_DOCS_STACKS; every AIDLC_FILES_CODE file and audit.md is in starter/aidlc-docs/; README, ignore, complexity, duplication and test command order match settings.conf and test_check.py. Page shows 7 groups, the field table and the SUBMISSION.md sample; downloads carry both; phone width 390 has no sideways scroll | pass |
