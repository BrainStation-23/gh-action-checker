# Smooth scrolling, lens and callouts: plan

## First round

With the mouse over the results page about twenty frames of a scroll came late, with the mouse at the edge about two. The
browser lit up every row and icon that slid past, opened and closed callouts, and drew the flow chart again.

| # | Step | Where |
|---|---|---|
| 1 | Lay a clear sheet between the mouse and the page while the page goes faster than 0.4 px per ms, under the bars | `lib/rush.ts`, `styles/base.css`, `app/shell.tsx` |
| 2 | Open no callout during a scroll, and none twice: the first move afterwards asks | `components/ui/tip.tsx`, `lib/scrolled.ts` |
| 3 | Hand a click on that falls on the sheet right after a fast scroll | `lib/rush.ts` |

## Second round

The first round measured scripts only, at one pixel per point. A Mac's screen has two, and there most of the work is the
graphics chip's. Measured that way:

| # | Cause | Mend | Where |
|---|---|---|---|
| 4 | Each bar blurred the page three times and bent it in three colours, on every frame of a scroll | one light blur, a thicker tint; only the search panel, which stands still, bends | `styles/motion.css`, `glass.css`, `tokens.css`, `components/ui/lens.tsx` |
| 5 | A light followed the pointer over the cards and had them painted again | gone | `lib/glint.ts` removed |
| 6 | Dots, water and the orb went on moving | they rest 2 to 3.5 seconds after they were seen or touched | `Dots.tsx`, `Water.tsx`, `Ring.tsx`, `growth/lib/pool.ts` |
| 7 | A class on the page's root had the whole page's style worked out while dots moved | gone | `Dots.tsx`, `styles/glass.css` |
| 8 | The lens needed 400 ms, and the next page was drawn in the middle of its way | about 130 ms, and the page is drawn when it is nearly there | `lib/glass.ts`, `lib/router.tsx` |
| 9 | Bars and columns grew step by step with new figures, so the page was laid out on every frame | they are there at once, only the colour blends | `styles/marks.css` |
| 10 | Motions of 300 to 1300 ms on what is used all day | 100 to 220 ms; the tour of the rules keeps longer ones | `styles/*.css`, `lib/unfold.ts`, `settle.tsx`, `rolling.tsx` |
| 11 | A callout slid from mark to mark | it is there at once | `styles/callout.css`, `components/ui/tip.tsx` |

Left out: another language for the server. It answers from memory in a few milliseconds, and none of the work above is its.
