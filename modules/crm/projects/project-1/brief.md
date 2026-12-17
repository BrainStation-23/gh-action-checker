# CRM module · Project 1: Leads and Pipeline

**Time:** about 2 hours, with AI assistance.

**Problem:** Acme Blooms, a flower shop, keeps enquiries in a notebook: some are lost, some are called twice, and the owner cannot see how much business is coming.

The three CRM projects ask for the same eight areas in the same order. Each project asks more of every area.

## Must have
| ID | Area | Requirement | Example |
|---|---|---|---|
| LP-01 | Record | Save a lead: name, phone, source (Phone, Facebook, Website), note, expected amount in taka. | Rina, 01711000000, Phone, "wedding on 20 Feb", ৳ 50,000 |
| LP-02 | Check | The same phone cannot be saved twice, however it is typed. | 01711-000000 or +8801711000000: refused |
| LP-03 | Flow | New, Proposal sent, then Won or Lost. Lost needs a reason. Won or Lost is closed. | Lost, "Too expensive" |
| LP-04 | Find | Search by name or phone, newest first. | Typing 01711 finds Rina |
| LP-05 | Access | One salesperson per lead. A salesperson sees only their own leads; the owner sees all. | Rina is Karim's; Sumi cannot open her |
| LP-06 | Time | Show the date a lead came in. Untouched for 7 days: Waiting. | Came in 2 Dec, no change: Waiting on 9 Dec |
| LP-07 | Numbers | Each step shows its number of leads and total amount. | Proposal sent: 3 leads, ৳ 1,40,000 |
| LP-08 | History | Keep every step change with who and when. | Karim moved Rina to Proposal sent, 3 Dec, 11:20 |

## Check these
| ID | Case | Expected |
|---|---|---|
| LP-C1 | Lead with no phone | Refused (422) |
| LP-C2 | Same phone typed as 01711-000000 | Refused (409) |
| LP-C3 | Marked Lost with no reason | Refused (422) |
| LP-C4 | A Won lead moved back to New | Refused (409) |
| LP-C5 | Sumi opens Karim's lead | Not found (404) |
| LP-C6 | Name written in Bangla | Saved, found and shown correctly |

## Not needed
Reminders, teams, quotations, emails, file uploads.

## Deliverables
The documents in `aidlc-docs/` (see the starter's `GUIDE.md`), working code with tests, and a filled-in `README.md`.

## How to submit
Fill in `SUBMISSION.md` (from the starter) with your name, repo, project and stack, commit it, and send the repo
link to the trainer. Permitted stack names and examples: `SUBMISSION-FORMAT.md` in the checker repo.
