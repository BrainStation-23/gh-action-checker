# Must-pass checks · plan

1. `config/settings.conf`: add `MUST_PASS` with its comment (MP-1).
2. `scripts/gates.py`: build one gate per must-pass item from the results the jobs already write: the AI-DLC items
   split into BMAD and the rest, lint and unit tests whole, the Gitleaks item of security; `verdict()` returns passed
   and the reason (MP-2, MP-3, MP-4).
3. `scripts/scoreboard.py`: Result column, sort passed first, CSV `result` and `needs`, index count (MP-5, MP-7).
4. `scripts/report.py`: a Must-pass checks section and a Kind column (MP-6).
5. Docs: README sections 7 and 11 and the Bangla summary, ARCHITECTURE section 9, `starter/GUIDE.md`,
   `docs/how-it-works.html` scoring section.
