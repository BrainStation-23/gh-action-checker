# Smooth scrolling, lens and callouts: verification

Measured on 2026-12-24 in Chrome on an Apple M4 with the real data, 1440 by 900, two pixels per point as on the Mac's own
screen. The graphics chip's time is counted too: the first round left it out, and so called the pages smooth too early.

| What | Before the second round | After |
|---|---|---|
| Graphics chip during a scroll, ms per second: results | 107 | 53 |
| The same: Git and AI | 171 | 84 |
| From pointing at a mark to its callout, typical ms: results | 24 | 14 |
| The same: Git and AI | 17 | 14 |
| Main thread while nobody touches the page, ms per second: home | 322 | 3 |
| The same: results | 286 | 3 |
| The same: Git and AI | 224 | 71 |
| The same: growth | 237 | 63 |
| Graphics chip at rest: home, results, Git and AI, growth | 63, 83, 19, 65 | 0, 0, 0, 17 |
| Graphics chip for one press of a tab: results | 326 | 197 |
| Another measure on Git and AI: longest gap between two frames, ms | 102 | 46 |

- One gap of 40 to 55 ms is left in each change of page. It falls 130 to 150 ms after the press, when the lens has arrived.
- The server answers from memory in milliseconds and has no part in this.

Not checked: Safari and Firefox, a real trackpad, a slow computer. How it feels while other programs keep the Mac busy.
