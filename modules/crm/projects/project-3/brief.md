# CRM module · Project 3: Quotations

**Time:** about 4 hours, with AI assistance.

**Problem:** Acme Furniture marks deals Won before customers agree to a price, changes prices after customers have seen them, and sends large offers without the director knowing.

The three CRM projects ask for the same eight areas in the same order. Each project asks more of every area.

## Must have
| ID | Area | Requirement | Example |
|---|---|---|---|
| QT-01 | Record | A deal has a customer, a salesperson and an expected amount. A quotation lists products from a price list with quantities and a total. | Sofa ৳ 60,000 + 2 cushions ৳ 1,500: ৳ 63,000 |
| QT-02 | Check | Quantity at least 1. A quotation keeps its prices when the price list changes. | Sofa rises to ৳ 65,000; the quotation still says ৳ 60,000 |
| QT-03 | Flow | Draft, Sent, then Accepted, Rejected or Expired. A sent quotation is never changed: make a new version. | Version 2, smaller sofa, ৳ 48,000 |
| QT-04 | Find | List deals by stage and customer; see every version of a deal's quotations. | Mr Hasan: v1 Rejected, v2 Sent |
| QT-05 | Access | A salesperson works only on their own deals. Above ৳ 1,00,000 needs the director's approval before sending. | ৳ 1,20,000 dining set waits for the director |
| QT-06 | Time | A sent quotation is valid for 15 days, then Expired and cannot be accepted. | Sent 1 Dec, accepted 17 Dec: refused |
| QT-07 | Numbers | Director sees deals won this month, their total, and accepted out of sent. | December: 7 won, ৳ 4,20,000, 7 of 18 accepted |
| QT-08 | History | Accepting makes the deal Won and cancels the other quotations, all at once or not at all. Never Won by hand; Lost with a reason. Every change kept with who and when. | Hasan accepts v2: Won, v1 cancelled |

## Check these
| ID | Case | Expected |
|---|---|---|
| QT-C1 | Quantity 0 | Refused (422) |
| QT-C2 | Change a sent quotation | Refused (409) |
| QT-C3 | Send ৳ 1,20,000 without approval | Refused (403) |
| QT-C4 | Accept an expired quotation | Refused (409) |
| QT-C5 | Two quotations of one deal accepted at the same moment | One wins; the other is refused (409) |
| QT-C6 | Deal marked Won directly | Refused (409) |

## Not needed
Invoices, payments, delivery, stock, discounts, taxes.

## Deliverables
The documents in `aidlc-docs/` (see the starter's `GUIDE.md`), working code with tests, and a filled-in `README.md`.

## How to submit
Fill in `SUBMISSION.md` (from the starter) with your name, repo, project and stack, commit it, and send the repo
link to the trainer. Permitted stack names and examples: `SUBMISSION-FORMAT.md` in the checker repo.
