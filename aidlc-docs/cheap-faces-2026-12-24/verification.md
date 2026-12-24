# The stack section scrolls smoothly, menus are liquid glass: verification

Measured on 2026-12-24 in Chrome on an Apple M4 with the real data, 1728 by 1080, two pixels per point, people hidden.

| The section "What the repos are built with", one scroll through it | Before | After |
|---|---|---|
| Graphics chip, ms | 56 to 121 | 20 to 32 |
| Frames that came late | 12 to 32 | 3 to 4 |
| Faces blurred by a filter | 109 | 0 |

- A page just opened, scrolled from its top to its end: 213 frames, none later than 17 ms. With the corner menu open: the same.
- Seen in pictures: the menu in light, dark and at 375 px; hidden faces in light and dark. No picture or initials can be read.
- 23 pages with people hidden, wide in English and at 390 px in Bangla: no name can be read. Shown again, all is sharp.
- All 524 tests, types, lint and the search for secrets pass.

A scroll that is made to stop inside the section shows one gap of about 250 ms at its end, also with no faces at all. It
comes when the measure ends and is not seen in a scroll through the whole page.

Not checked: Safari and Firefox (a menu there is frosted, without the bent rim), a real trackpad, a slow computer.
