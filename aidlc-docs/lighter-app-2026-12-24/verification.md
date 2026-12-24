# A lighter app: verification

Checked 2026-12-24, in headless Chrome on the built pages and on port 8770:

- All 414 backend tests, the types of the server and the pages, the lint and the scan for secrets pass.
- Faults found and mended: a second quick press was lost because it started from the old address; `%` and `%FF` in an
  address broke the page; a path with `..` was asked of git; a repo's own answer without a branch failed; the branch name
  vanished on a learner's page at 768 px; one gap on the Runs page was twice the others.
- The slim answer for everyone first emptied the report "Claims that do not match", as reports read the same data. The
  server now keeps the whole and only the page's answer is slim.
- Left alone, the first page draws 60 frames a second for eight seconds and then none. Runs costs 3% of one processor and
  Results 2%.
- 600 invented people in 20 modules: every page was ready within 0.75 seconds, the longest task took 133 ms, and the
  activity answer was 576 KB on the way.
- 77 texts of the pages went from about 7,000 letters to 4,000 in English, with their Bangla. Two more that no page used are
  gone.
- Texts whose ends are hidden were pointed at on 18 pages, in Bangla at 1440 px and in both languages at 375 px. The
  callout had the whole of all but one, a path on the Growth page at 375 px in English.
- Every page was looked at in light and dark, at 1440, 768 and 375 px.
- 53 presses on the tab tracks of all pages left the lens where it belongs. Of five moves between tabs and five between
  pages, one had a frame later than 34 ms: 50 ms, on the way to Git and AI.
- The glass of the tabs leapt: it went up to 150 px in one frame and is 100 px wide. Its front now leads and its end
  follows, so it stretches as it goes and each frame shares ground with the one before (32% at least in the last
  measurement, over 640 px). It is in place after 0.28 seconds for a neighbour and 0.4 for the far end. It stops
  bending what is under it before it turns solid, so no word is seen twice, and after a late frame it goes on from where it was.

Known:

- Two presses of a table heading within about 40 ms count as one: the browser is taking the picture the rows move from.
- Without a token GitHub answers 60 questions an hour. After that the Runs tab says so and offers to ask again.

Not checked:

- A real phone, the real Safari, a screen reader.
- A real group of hundreds: the 600 people were copies of the present ones.
