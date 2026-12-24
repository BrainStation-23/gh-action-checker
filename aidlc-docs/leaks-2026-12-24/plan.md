# Bugs, memory and CPU leaks: plan

| Found | Mended in |
|---|---|
| `REPO_CACHE_MB` counted only the plain body of an answer, not the packed one, its key or its frame: 12 MB of small answers took 79 MB | `support/kept.py`, `activity/service.py` |
| `RUN_CACHE_MB` measured logs as text and kept them as objects: 8 MB took 29 MB | `host/runs.py` keeps the text |
| Shades of a mark were kept for every warmth ever drawn, without end | `reports/draw/paint.py`, at most 512 |
| Counts and host news of who left the list stayed until a restart | `activity/service.py`, `host/service.py` |
| A read of git that broke left its timer running and the process alive | `activity/git.py` |
| A refusal of the code host left its connection open | `host/client.py` |
| The last melted shape of each layer stayed in memory after it was gone from the page | `lib/ink.ts` |
| The installed site kept the name of the language before | `lib/lang.ts`, `app/App.tsx` |
