# CRM module · Project 1: Leads and Pipeline

**Time:** about 2 hours, with AI assistance.

**Problem:** Acme Blooms, a flower shop, keeps enquiries in a notebook: some are lost, some are called twice, and the owner cannot see how much business is coming.

## Must have
| ID | Requirement | Example |
|---|---|---|
| LP-01 | Save a lead: name, phone, source (Phone, Facebook, Website), note. | Rina, 01711000000, Phone, "wedding on 20 Feb" |
| LP-02 | The same phone cannot be saved twice. | Rina phones again: "Already saved." |
| LP-03 | Each lead has one salesperson and an expected amount in taka. | Karim, ৳ 50,000 |
| LP-04 | Move a lead: New, Proposal sent, Won or Lost. Lost needs a reason. | Lost, "Too expensive" |
| LP-05 | Find a lead by name or phone. | Typing 01711 finds Rina |
| LP-06 | Show each step with its number of leads and total amount. | Proposal sent: 3 leads, ৳ 1,40,000 |

## Check these
| ID | Case | Expected |
|---|---|---|
| LP-C1 | Lead with no phone | Refused (422) |
| LP-C2 | Same phone typed as 01711-000000 | Treated as the same number: refused |
| LP-C3 | Marked Lost with no reason | Refused (422) |
| LP-C4 | Name written in Bangla | Saved, found and shown correctly |

## Not needed
Reminders, teams, quotations, emails.

## Deliverables
The documents in `aidlc-docs/` (see the starter's `GUIDE.md`), working code with tests, and a filled-in `README.md`.

## How to submit
Fill in `SUBMISSION.md` (from the starter) with your name, repo, project and stack, commit it, and send the repo
link to the trainer. Permitted stack names and examples: `SUBMISSION-FORMAT.md` in the checker repo.
