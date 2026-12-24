# Plan

| Part | Where |
|---|---|
| `--smooth`: how much more radius a smooth corner needs (1.7, or 1 where the browser has none) | `styles/tokens.css` |
| One light for a card in place of rim, haze and glow; softer shadows in three layers | `styles/tokens.css` (`--lens`, `--rest`, `--lift`) |
| Chips as a tint of their tone, all 26 px high | `styles/base.css` (`.chip`), `--chip-share` |
| Menus: rounder, taller rows, a row that is pressed answers, they grow from their button | `styles/base.css` (`.menu-box`) |
| Groups in the help menu, the menu of a phone and the settings | `styles/controls.css`, `app/settings.tsx` |
| What is hidden: a round sign that is lit while it is on | `styles/veil.css` |
| Branch, commit and link in one capsule | `styles/refs.css` |

No new library, no new words, no new request to the server.
