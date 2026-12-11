# Plan

1. Prove the pass rule with a run of `scoring.summarize` on cases where should and good items fail, are missing or do not apply (CG-5); reword the category notes.
2. `site_data.py` writes `docs/data/site.js` (results, scoring, glossary, steps, guide) and runs by hand; glossary and steps move to `config/site/` so a push that changes them starts a run; drop `results.json` and `scoring.json` (CG-3, CG-6).
3. Results scripts become classic scripts sharing `window.gac`; `dom.js` moves to `assets/js/`; the sprite moves into `icons.js` with `i-` ids; the disk hint goes (CG-6).
4. Line map: labels on a stage-coloured backing, close neighbours put theirs above the line; the map header wraps on a phone (CG-7).
5. `config/guide.yml`, `modules/hr/guide.yml`, `modules/_template/guide.yml`, `new_module.py` and the new-module summary (CG-3, CG-4).
6. `guide.html`, `guide.css`, `guide.js`; a Guide link in every bar and footer (CG-1, CG-2).
7. Verify at 1440, 1024 and 390, light and dark, over http and from disk; add a throwaway second module in the scratch copy to prove CG-4, then delete it.
8. Rules as `{text, example}` in the guide files; `guide.js` and `guide.css` show the example (CG-8).
9. `site_data.py` bundles the reader files; `read.html`, `read.css`, `markdown.js`, `diagram.js`, `read.js`; every footer and guide link to a markdown file goes to the reader (CG-9, CG-10).
10. Story lines as `{text, example}` in `modules/hr/guide.yml` and the template; the new rules in `config/guide.yml` and `starter/ENGINEERING-RULES.md` (CG-11, CG-12).
11. Diagram rules as must and testing rules as should in `config/guide.yml` and `starter/ENGINEERING-RULES.md` (CG-13, CG-14).
12. `check_ignore_files` in `aidlc_check.py` with its settings; `starter/.dockerignore`; rules in the guide and the starter docs; `.github/workflows/site.yml` (CG-15 to CG-17).
13. Console type: Geist Mono woff2 (latin, latin-ext, latin italic) and its licence in `docs/assets/fonts/`, `@font-face` and the mono stack in `base.css`, a preload of the latin file on each page, `--face` set to that stack, display sizes and tracking per page, `.prompt` caret on page titles, terminal code blocks and heading marks in `read.css`, step text in the guide's path wrapped for mono (CG-18).
