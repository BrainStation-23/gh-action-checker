# One list of languages

The code asked "is it Bangla?" in many places, and `main.tsx` named the Bangla font. A third language, or another font,
would have meant finding each of them.

1. What a language needs (its name, locale, digits, how large numbers are cut short, the letters of a loading shape) stands
   in one file.
2. No page and no part of the server compares a language with "bn" or "en".
3. The font to fetch first follows from the stylesheet.
4. Nothing changes for a reader.

[Answer]: asked by the owner on 2026-12-24, about the font line in `main.tsx`.
