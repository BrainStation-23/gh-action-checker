# Verification: one list of languages

| Check | Result |
|---|---|
| `test_locales` (names, digits, missing file, unknown language) | 4 tests pass |
| Every backend test | see `leaks-2026-12-24/verification.md` |
| Both languages in Chrome: first visit, switch, back | language, button, heading and web font right, no errors |
| `data-langs` on the script tag | `en bn`, from the list |
| Name of the installed site after a switch | was still the old language; now follows it |

Mended on the way: the new module first had the name of an existing one, `languages.py`, and covered it. That file is
back as committed, and the new one is `locales.py`.

Not checked: Firefox, Safari.
