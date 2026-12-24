# A part that breaks costs only itself: verification

Checked on 2026-12-24 on the built container, with Chrome.

| What was broken | What the page did |
|---|---|
| The server failed on one question | one card says so with the number, the rest stays; not asked again |
| No answer at all | asked three times, then the same |
| An answer cut in the middle | asked three times, then the same |
| An answer without a field that is needed | the card of that field says so |
| One field named as broken by the server | only the cards that need it say so |

- Each of these wrote one line of JSON from the browser, with the page, the card, the address without ids, the time it took and
  the number of the question.
- The tests break each part of the big answers in turn, and look for names of learners in the lines of the log.
- axios adds 62 kB to the first script, before it is packed.

Not checked: the log in Loki or Elastic.
