# Plan

1. Rewrite `modules/hr/guide.yml` as product-owner briefs (story, task, start, needs, ui, decide, out), deeper for project 1 and shorter for project 3; add `common` and `words`; the template lists every field (QP-1, QP-2).
2. `config/guide.yml`: `paper` with title, lede, instructions (the BMAD order with a worked example) and words (BRD, PRD, epic, user story, acceptance criteria, QA checkpoint...); plainer path lines; a Question paper link (QP-2).
3. `site_data.py`: level and time on each story, `common` and `words` per module, and `problem-statements.md` written from the data; `site.yml` commits it; `new_module.py` stops copying the old template (QP-5, QP-7).
4. `paper/model.js` (blocks and sheets), `paper/pdf.js` (Courier, WinAnsi, page numbers, soft page breaks), `paper/xlsx.js` (stored zip with CRC-32, inline strings, frozen header rows) (QP-4).
5. `paper.html`, `paper.css`, `paper.js`: the preview and the maker; `i-paper` and `i-down` icons; a Paper link in every bar (QP-3).
6. The guide's story slide lists the needs and links to the paper; `brief.md` links read "detailed spec"; the reader's back link knows the paper (QP-6).
7. README and ARCHITECTURE.
