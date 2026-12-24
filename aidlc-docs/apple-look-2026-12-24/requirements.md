# Cards, chips and menus

**Asked:** make the cards, the chips and all menus look and feel more like Apple's own, in light, dark and on a phone. The look the site has stays: soft colours, glass, one edge for each control.

## What was wrong

- The corners were smooth (`corner-shape: squircle`) but had the radius of a round one. A smooth corner looks much tighter at the same radius, so cards and icon tiles looked nearly square.
- In light, a card had a white line, a hazy white rim and a coloured glow along its edges.
- A menu was one flat list. Pages, documents and settings ran into each other.
- Chips had a solid ground of their own, which did not fit the card under them.

## Done when

- Every smooth corner takes its size from one place, and looks as round in a browser that does not know smooth corners.
- A card has one line and one light along its top.
- What belongs together in a menu lies on a sheet of its own. A press is answered at once.
- No page is wider than its window at 375 px, and every text keeps the contrast it needs.
