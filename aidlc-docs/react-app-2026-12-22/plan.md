# React app · plan

1. `codes/backend/`: `data.py` reads the repo's files and keeps one ready answer per page and language until a file changes;
   `main.py` holds the routes, the Sync guard and the page fallback.
2. `codes/backend/lang/`: `en.json` and `bn.json` hold the labels; `bn.text.json` maps English source text to Bangla. Text with no
   entry is shown in English.
3. `codes/frontend/src/`: `lib/` (data, words, router), `ui/` (shared controls), `files/` (downloads), `pages/`, `styles/`.
4. Each page is its own file for the browser, loaded when it is opened.
5. The old site stays until the owner decides to replace it.
