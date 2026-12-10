# Results site · verification

Checked on a copy of the repo with 15 invented learners (`Learner 01` to `Learner 15`, `learner-01/hr-…` repos),
served on 127.0.0.1, never on GitHub.

| Requirement | How it was checked | Result |
|---|---|---|
| RS-1 | Two scoreboard runs with the same results and different run links: `site.json` and `results.json` byte for byte the same | done |
| RS-2 | `write_site()` reads every module's `site.json`; one module's run rewrites only its own | done (by reading the code; one module in the sample) |
| RS-3 | Page loads only its own files; no request leaves 127.0.0.1 | done |
| RS-4, RS-5 | Screenshots at 1440 and 390, light and dark | done |
| RS-6 | Report of Learner 03 and Learner 04: verdict, must-pass list, marks, every section | done |
| RS-7 | Lint partial bar: 4 of 15 and a chip; score 80–100% column: 9 of 15; the chip clears back to 15 | done |
| RS-8 | `?theme=dark` and `?theme=light`, the switch, saved choice | done |
| RS-9 | 375 px: sheet opens on a square, Escape closes it, focus returns to the square | done; dragging the grip by finger not tried on a real phone |
| RS-10 | Entrance, bars and report animation seen; reduced motion rule present | seen in the browser; reduced motion not toggled |
| RS-11 | Named controls, focus ring, arrow keys in code | partly: no screen reader run |
| RS-12 | `base.css`, `theme-boot.js` and `theme.js` loaded by both pages; page CSS/JS only page parts | done |
| RS-13 | Values set with `textContent`; the run link shown only for `https://` | done |

Also: impeccable detector clean on both pages; no console errors; ruff, actionlint and Gitleaks clean.

Not checked: GitHub Pages itself (needs Settings → Pages), a real run's data, Safari and Firefox.
