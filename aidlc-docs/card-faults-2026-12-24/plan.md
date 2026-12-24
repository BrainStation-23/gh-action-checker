# A part that breaks costs only itself: plan

| Part | Where |
|---|---|
| Each part of an answer is made by itself; what is missing is named in `broken` with its number | `app/support/parts.py`; used by the activity, the site's own answer, the host news and the reports |
| What the app did not plan for is a 503 with its number, not a 500 | `app/watch.py` |
| One form for every line, and which word belongs under which question | `app/support/journal.py` |
| What a page tells of itself | `app/api_upkeep.py`, `lib/faults.ts` |
| The one client: axios over the browser's `fetch`, so the answers that are on their way before the code are used | `lib/http.ts` |
| Callers moved to it | `lib/api.ts`, `pace.ts`, `outage.ts`, `save.ts`, `host/ask.ts` for our own server, `app/sync.tsx`, the API page |
| Settings | `PAGE_SECONDS`, `PAGE_RETRIES`, `PAGE_WAIT_MS` (new), `LOG_FORM=json` as the default |

The browser asks the code host itself with plain `fetch`: another server, other rules, and no number of ours may go there.
