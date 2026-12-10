# Candidate guide, pass rule check, pages from disk, line map labels

Asked on 2026-12-10: one more page, made like a presentation, for candidates: the three stories with no level and no
stack, and high-level must / must not, should / should not and good to have, so learners can make their own
decisions; check that a missing should or good item never fails a learner, in the config and the AI-DLC docs; fix
the overlapping labels on the line map; make it easy to add the next modules. Also asked, with a
screenshot: the pages opened from disk showed no data and no icons.

| ID | Requirement |
|---|---|
| CG-1 | `docs/guide.html`: a cover with the module and its stories, the path of one submission as a steps diagram, one slide per story, how the checker marks it, do and don't, your call, links. One screen per slide on a wide screen (gentle snap, dot rail, arrow and Page keys); a plain scroll on a phone. Light, dark, reduced motion. |
| CG-2 | No level (junior, mid, senior) and no stack anywhere in the guide. |
| CG-3 | Shared rules in `config/guide.yml` (path; rules: must, must_not, should, should_not, good, yours; links). Each module's stories, and optional extra rules, in `modules/<key>/guide.yml`. Marks, categories and the pass rule come from the module's scoring rules, never from the guide files. |
| CG-4 | A new module gets `guide.yml` from `modules/_template` through `new_module.py` and the new-module workflow; a story not written yet shows its project's title without the level prefix. Two or more modules show as chips. |
| CG-5 | Only items of a `required: true` category decide pass or fail. A should or good item that fails, has no result or does not apply never fails a learner; one that does not apply is left out of the total. The category notes say so. |
| CG-6 | Every page works opened from disk: data in one classic script `docs/data/site.js`, icons added inline by `assets/js/icons.js`, no ES modules and no fetch. |
| CG-7 | Line map labels never touch each other or the rails, at desktop and tablet widths; no sideways scroll on a phone. |

Asked next: write the guide's rules in plainer words with a very short example each; show the submission format and the
other markdown files in the site's look, theme included, with a way back to the guide.

| ID | Requirement |
|---|---|
| CG-8 | Every rule in the guide is one plain sentence with an optional one-line `example`, shown under it. |
| CG-9 | `docs/read.html?doc=<key>` shows a markdown file of the repo in the site's look, light and dark: headings with GitHub's ids, tables, lists, quotes, code with a copy button, and Mermaid drawn without an outside script (a straight chain as steps, else its links grouped by where they start, the source one click away). The files are listed in `config/guide.yml` (`docs:`) plus every brief; a brief's title drops its level. |
| CG-10 | Every link to a markdown file on the site opens the reader, never a raw file outside `docs/` (which GitHub Pages does not serve). A link inside a file to another bundled file stays in the reader; any other file opens on GitHub. "Back to the guide" returns to the slide that opened it. |

Asked next: each story's lines simpler, with a short example; and rules for commits, AI co-authors, extra documents,
extra comments and machine-made screens, sorted into must and should.

| ID | Requirement |
|---|---|
| CG-11 | A story's "Done when" and "Your call" lines are plain sentences with an optional one-line `example`, like the rules. |
| CG-12 | Must: every commit message starts with its type (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`). Must not: an AI tool as co-author (`Co-Authored-By:`). Should not: documents nobody asked for; comments that repeat the code; a screen that looks machine-made. The same rules are in `starter/ENGINEERING-RULES.md`. The checker does not test these; a reviewer does. |

Asked next: the architecture and database diagrams must be in the application; add UI testing and the other kinds of
testing.

| ID | Requirement |
|---|---|
| CG-13 | Must: an architecture diagram and a database diagram (ERD) in `aidlc-docs/inception/application-design/`, as a Mermaid block or an image. This is what the existing "diagrams" check of the AI-DLC item already tests (`AIDLC_DIAGRAMS=architecture,data-model`), so a missing one fails AI-DLC and docs. |
| CG-14 | Should: API tests (each endpoint once with good and once with bad input) and UI tests of the main journeys with a browser test tool from the permitted list, in their own folder listed as a part; once listed, they run inside Unit tests, so a failing UI test lowers that must item. Same lines in `starter/ENGINEERING-RULES.md`. |

Asked next: .gitignore, .dockerignore and ignoring AI tool skills as a must, by standard practice; keep CI and the
docs up to date.

| ID | Requirement |
|---|---|
| CG-15 | The AI-DLC and docs item (must) gains an "ignore files" part for the code track: a root `.gitignore` covering `.env` and every `AI_TOOL_DIRS` folder; no AI tool folder committed; a `.dockerignore` covering `.git` and `.env` beside each Dockerfile or at the root. Settings `IGNORE_FILES_REQUIRED`, `GITIGNORE_MUST_COVER`, `DOCKERIGNORE_MUST_COVER`, `AI_TOOL_DIRS`; false makes it a warning. |
| CG-16 | The starter ships a `.dockerignore`; the guide, `starter/GUIDE.md`, `starter/ENGINEERING-RULES.md`, README and ARCHITECTURE describe the rule; lint skips the AI tool folders. |
| CG-17 | A `site` workflow rebuilds `docs/data/site.js` after a push that changes a file the site shows (guide, glossary, steps, scoring, briefs, README, ARCHITECTURE, SECURITY, submission format, starter guide); it checks nobody and commits only `docs/data`. |

Asked next: shell-console typography across the site, more refined.

| ID | Requirement |
|---|---|
| CG-18 | Every page speaks in one monospace voice Geist Mono, self-hosted under SIL OFL 1.1 from `docs/assets/fonts/` (no outside font host), with the platform's mono stack (SF Mono, Cascadia, Menlo...) as the fallback so `file://` still reads well; display sizes are scaled for the wider glyphs; page titles end in an accent caret that blinks a few times and then holds (still under reduced motion); the reader marks headings `##` / `###`, shows code blocks as a terminal in both themes and drops one-sided bars from quotes and the contents list. |
