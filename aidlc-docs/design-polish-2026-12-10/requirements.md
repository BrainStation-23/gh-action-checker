# Site design pass: shellconsole look, chips, glossary, spacing, nav and footer

Asked on 2026-12-10: fix icons, alignment, placeholders, filters, typography, motion, blur and the liquid glass look
on both pages, in the style of the shellconsole app; chips with icons for choices under five options; a glossary
card for short terms (Trivy, SonarCloud, Semgrep, CodeQL, AI-DLC, BMAD and others); even gaps between sections;
a better top bar and footer; no underlined link; light, dark and phone; keep it fast; make the copy read less
machine-written.

| ID | Requirement |
|---|---|
| DP-1 | One token set in `base.css`: system font, oklch neutrals with one warm accent, signal colours with darker text twins, spacing `--s1..--s7`, `--gap`, `--section`, `--pad`, four radii, motion `--quick/--base/--page` with one no-overshoot spring curve. |
| DP-2 | Live blur only on chrome (top bar, phone sheet, glossary card, tooltip); panes in the flow are frosted fills with no `backdrop-filter`. |
| DP-3 | One icon sprite `docs/assets/icons.svg` for both pages; no inline icon paths in page code. |
| DP-4 | A choice with fewer than five options is a chip row (`.seg`) with an icon per option and a sliding thumb; five or more is a select. On phones a chip row scrolls sideways and never cuts a label. |
| DP-5 | `docs/data/glossary.json` holds every short term, its aliases, kind and one sentence. Terms in text under `[data-glossary]` get a dotted mark and a card on hover, focus or tap; links, buttons, code and the learner table are skipped; one mark per term per block. |
| DP-6 | Placeholders (bones) hold the layout while data loads and go away once it is drawn or fails. |
| DP-7 | Same top bar (glass capsule: brand, last update, page chips, theme switch) and same footer (brand, one line, document links with icons, back to top) on both pages. |
| DP-8 | No link is underlined; links show state by colour and fill. |
| DP-9 | How-it-works uses the same tokens: the run map on a dark stage in both themes, the selected block in the accent, panes for the detail and the example, status chips with icons. |
| DP-10 | Reduced motion, reduced transparency and more contrast are honoured; the theme switch reveals from the button. |
| DP-11 | Page copy checked with unslop; only confirmed defects rewritten, facts unchanged. |
