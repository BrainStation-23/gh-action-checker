# True numbers and calmer pages: verification

Checked on 2026-12-25, on the app as it is built for use.

| What | Result |
|---|---|
| Backend tests, types, lint, code format | 533 tests pass; the other three are clean |
| Overlapping texts, names shown: 18 pages, dark in Bangla at 834 and 390 px, light in English at 1024 and 390 px | one, on the first page; fixed. That page, two reports and the results were checked again at 390, 834 and 1440 px: none |
| Menus opened on a tablet and a phone, dark, in Bangla | 74 menus, none cut off |
| Filters picked, left out and cleared on five pages, on a phone and a tablet | counts and pills are right, no menu leaves the screen |
| Rows after a filter changes, frame by frame | they slide or fade; before, they jumped on the results and the reports |
| Typing an English name in the filter on a Bangla page | found nothing before; finds the value now |
| 13 reports in 8 kinds of file, both languages, whole and for one module | same number of rows as the page; every sum equals its rows |
| The spreadsheet of a report without sums | had an empty "Total" row; it is gone |
| The Bangla of the interface and of the guide | read beside the English; about 170 texts now use one word for one thing, and six broken or unclear ones are fixed |
| Letters | every language file is valid UTF-8 with no broken letter |

## The table of a report on a phone

The name took the whole screen. It is narrow now and stays in place while the other columns slide under it.

## Tailwind

Not used. The styles are 49 files with 4,402 rules, and 2,551 of them depend on a state or on another element. They are
83 KB compressed in all, and a page loads 22 KB and 5 to 7 KB of its own. Tailwind would move the rules into the
components rather than remove them.

## Speed

The interface before this change and after it were measured in turn, on the same data, with the processor slowed to half.

- Results page, three rounds each: a callout is drawn after 18, 18 and 19 ms before, and 17, 21 and 23 ms after. The
  rounds differ among themselves by as much.
- Scrolling on five pages, two rounds each: no page is clearly slower. The numbers swing with the load of the machine.

## Not verified

- Safari, Firefox, a real phone, and Lighthouse.
- The text inside the PDF files; they were only checked to open as whole files.
- The run on GitHub: nothing of it was changed.
