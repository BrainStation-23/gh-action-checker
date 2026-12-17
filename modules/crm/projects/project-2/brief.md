# CRM module · Project 2: Sales Follow-ups

**Time:** about 3 hours, with AI assistance.

**Problem:** Acme Tees salespeople promise to call customers back and forget; the manager cannot see who is falling behind or hand work over when someone is away.

The three CRM projects ask for the same eight areas in the same order. Each project asks more of every area.

## Must have
| ID | Area | Requirement | Example |
|---|---|---|---|
| SF-01 | Record | A lead has one salesperson. Plan a call or meeting on it with date, time and note. | Sumi: "Call the school on Sunday, 11:00, about sizes" |
| SF-02 | Check | No call in the past, and no two calls for one salesperson at the same time. | A second Sunday 11:00 call: refused |
| SF-03 | Flow | Planned, then Done (what happened) or Cancelled (reason). Done or Cancelled is final. | Done: "They want 100 M and 50 L" |
| SF-04 | Find | Each salesperson sees their calls as Overdue, Today, Upcoming. | Monday: the Sunday call is Overdue |
| SF-05 | Access | A salesperson sees only their own. The manager sees all and can hand a lead over; its open calls go with it. | Sumi on leave: the school goes to Jamil |
| SF-06 | Time | Dates in Dhaka time. A call can be moved; the old date is kept. | Moved from Sunday to Tuesday |
| SF-07 | Numbers | Manager sees, per salesperson, overdue calls and calls done this week. | Jamil: 4 overdue, 6 done |
| SF-08 | History | Each lead lists its calls, moves and hand-overs in order, with who and when. | Manager gave the school to Jamil, 12 Dec, 09:05 |

## Check these
| ID | Case | Expected |
|---|---|---|
| SF-C1 | Call planned for yesterday | Refused (422) |
| SF-C2 | Two calls for Sumi at Sunday 11:00 | Refused (409) |
| SF-C3 | A call marked Done twice | Refused (409) |
| SF-C4 | Jamil opens Sumi's lead | Not found (404) |
| SF-C5 | A call due today, checked at 11:30 pm | Still Today |
| SF-C6 | Lead handed to Jamil | Its open calls show in Jamil's list, not Sumi's |

## Not needed
Automatic assignment, teams, SMS, emails, quotations.

## Deliverables
The documents in `aidlc-docs/` (see the starter's `GUIDE.md`), working code with tests, and a filled-in `README.md`.

## How to submit
Fill in `SUBMISSION.md` (from the starter) with your name, repo, project and stack, commit it, and send the repo
link to the trainer. Permitted stack names and examples: `SUBMISSION-FORMAT.md` in the checker repo.
