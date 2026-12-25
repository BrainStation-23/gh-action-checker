# Tools for trainers and learners: verification

Checked on 2026-12-25, on this machine, with Chrome.

| What | Result |
|---|---|
| Backend tests | 565 pass, five of them new for the signs of modules, projects, bands and starts |
| Tests of the pages | 17 pass |
| Types on both sides, lint, unused code | no findings |
| Joined styles | the computed styles of 12 rules on 10 pages are the same as before |
| Lists from the backend | a module, project, band, start or fact without a drawn sign fails a test |
| Similar code | the real copies: the most any repo shares is 0.9 % of its code, so no pair is worth a look |
| The pair side by side | seen with the limits lowered on a trial server |
| The key | opens, locks again, a wrong one is refused; closed with `ALLOWED_HOSTS` and no key, by tests |
| Notes | written and shown on a trial server, deleted by tests; the copy command and the way back tried in a container of the image |
| Alerts | what is told, once each and without a name: by tests |
| Pages | every page opened in Bangla at 1440; the new ones at 390, 834 and 1440, light and dark, English and Bangla: no page error, none wider than the screen |
| People hidden | the texts of the new pages tell no name; a Bangla title that was blurred by mistake is shown again |
| Menus, names shown | 35 menus opened, none cut; no text on top of another |
| Scrolling Results, Git and AI, How it works and the trainer's page | no task over 50 ms; a callout is drawn in 14 to 20 ms (median) |
| Memory of the container | 60 to 66 MB of 192 right after the start |

## Not verified

- A message that arrives in a real chat or mailbox: no address is set. `make alert` tries it.
- The trainer's key behind a real proxy.
- Safari, Firefox and a real phone.
