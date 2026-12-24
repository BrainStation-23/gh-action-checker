# Plan

| Part | Where |
|---|---|
| The list, one entry for each value of `Lang` | `codes/backend/resources/config/langs.yml` |
| The server reads it: digits, names of technologies and hosts, the texts to fall back on | `app/support/locales.py`, `answers.py`, `tech.py`, `codehost.py` |
| `make enums` writes it for the pages, which need it before the server answers | `app/console/enums.py`, `lib/enums.generated.ts` |
| The language now, the next one, and the font of its letters | `lib/lang.ts` |
| The script that runs before the first paint is told the languages by the build | `build/page-langs.ts`, `public/theme.js` |
| The words for when the server is down come from every `outage.<lang>.json` there is | `app/outage.tsx` |

To add a language: a value in `Lang`, an entry in `langs.yml`, `<lang>.json` and `outage.<lang>.json`, then `make enums`.
A face of its own, and the leading its letters need, go into `styles/fonts.css` and `tokens.css`: rules of a script belong there.
