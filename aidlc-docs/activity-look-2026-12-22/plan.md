# Plan

1. `codes/backend/app/`: `enums.py`, `settings.py`, `contracts.py`, `web.py`, `support/`, and one folder per module
   (`modules/site`, `modules/activity`). `main.py` only starts it. Settings files and words move to `resources/`.
2. `modules/activity`: `git.py` keeps a bare copy per repo, `history.py` and `code.py` count, `tools.py` finds AI traces
   from `resources/config/ai-tools.yml`, `service.py` refreshes in the background and serves the last good answer.
3. `codes/frontend/src/`: `app`, `components/{ui,charts}`, `lib`, `modules/<page>`, `styles`. `lib/enums.generated.ts`
   comes from `make enums`; `make enums-check` fails when it is old.
4. Tokens and glass in `styles/tokens.css`, charts drawn as SVG from the tokens, no chart library.
5. Page `/activity` and tab `activity` on a learner's page.
6. Checks: `make test`, strict types, both themes, both languages, 375 px, speed against the last build, gitleaks,
   the container's limits.
