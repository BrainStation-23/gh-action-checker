# Files, counts and a sign while people are hidden: plan

| Part | Where |
|---|---|
| The weekly lines, as a comment; the "By the clock" part of the page needs a schedule | `check-all.yml`, `modules/site/how.py`, `resources/config/how.yml` |
| The rule for files: 403 unless the page says `unseen=off`; without a word `HIDDEN` decides | `app/shown.py`, `api.py`, `api_documents.py` |
| Which columns and drawn parts count commits | `reports/query.py`, `reports/digests/` |
| Numbers that count something: `data-counts` on a figure or a chart | `lib/veil.ts`, `components/charts/`, `reports/components/` |
| "12 commits" in a sentence, in both languages: `names.counted` | `lib/secrets.ts`, `resources/lang/` |
| The message, the sign, the closed buttons | `components/ui/toast.tsx`, `app/hiding.tsx`, `components/ui/closed.tsx`, `styles/hiding.css` |
| The springs, in a file of their own | `lib/moves.ts`, `lib/springs.ts` |
| The key under a chart: a line above it and more room. The rule that centres the last part of a card had taken its margin away | `styles/surfaces.css`, `results.css` |
| A logo's address carries a mark of what the logos look like, so no browser shows an old one for a day | `build/logos-mark.ts`, `components/ui/icon.tsx` |
| Docker's present logo in the chips too, as on docker.com; 20 logos and the signs of TypeScript, JavaScript and CSS without their box, cropped to the sign | `public/logos/`, `src/sprite.svg` |

This hides names during a demonstration. It is no sign-in: whoever can open the site can show people again.
