# CRM module · Project 2: Sales Follow-ups

**Time:** about 3 hours, with AI assistance.

**Problem:** At Acme Tees, a T-shirt shop, salespeople promise to call customers back and forget, and the manager cannot see who is falling behind.

## Must have
| ID | Requirement | Example |
|---|---|---|
| SF-01 | Each lead belongs to one salesperson. | The school's 150-shirt order belongs to Sumi |
| SF-02 | Plan a call or meeting on a lead with a date and a note. | "Call the school on Sunday about sizes." |
| SF-03 | Mark it done and write what happened. | "They want 100 M and 50 L." |
| SF-04 | Move a planned call to another date. | Call on Tuesday instead |
| SF-05 | Each salesperson sees their calls as Overdue, Today or Upcoming. | On Monday the Sunday call is Overdue |
| SF-06 | The manager sees each salesperson's overdue calls. A salesperson sees only their own leads. | Jamil: 4 overdue, Sumi: 0 |

## Check these
| ID | Case | Expected |
|---|---|---|
| SF-C1 | Call planned for a date in the past | Refused (422) |
| SF-C2 | The same call marked done twice | Refused (409) |
| SF-C3 | Jamil opens Sumi's lead | Not found (404) |
| SF-C4 | A call due today, checked at 11:30 pm | Still Today, not Overdue |

## Not needed
Automatic assignment, teams, SMS, emails, quotations.

## Deliverables
The documents in `aidlc-docs/` (see the starter's `GUIDE.md`), working code with tests, and a filled-in `README.md`.

## How to submit
Fill in `SUBMISSION.md` (from the starter) with your name, repo, project and stack, commit it, and send the repo
link to the trainer. Permitted stack names and examples: `SUBMISSION-FORMAT.md` in the checker repo.
