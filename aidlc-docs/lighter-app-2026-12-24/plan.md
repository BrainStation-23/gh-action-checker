# A lighter app: plan

| # | Step | Where |
|---|---|---|
| 1 | Count contributors by their share of the commits | `activity/people.py`, `Contributors.tsx` |
| 2 | One token for the gap between parts, lighter lines | `styles/tokens.css` and the page styles |
| 3 | Let endless movements rest, and draw the countdown in steps | `base.css` |
| 4 | Send a slim answer for everyone and the whole one for a single repo | `activity/service.py`, `site/source.py` |
| 5 | Read the address at the moment of the press, and refuse broken ones | `lib/router.tsx`, `activity/browse.py` |
| 6 | Move tabs from the side they stand on | `Learner.tsx`, `learner.css` |
| 7 | Shorten the texts in both languages | `resources/lang/en.json`, `bn.json` |
| 8 | Put the whole of a cut text in its callout | `lib/callout.ts`, `ui/tip.tsx` |

JSON stays the form of the answers: reading one takes under half a millisecond, a binary form is no faster and is larger
once packed.
